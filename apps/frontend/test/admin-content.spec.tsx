import type { AdminWord } from '@open-lang/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { ADA, GRACE } from './admin-page';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend } from './backend';
import {
  backendHasContent,
  contentLesson,
  contentSentence,
  contentWord,
} from './content-backend';
import { browserHasDialogs } from './fake-dialog';

beforeEach(() => {
  browserHasDialogs();
});

/** Opens the page as Grace, an Admin, once its paths are there. */
async function openContent(address = '/admin/content') {
  browserIsSignedInAs(GRACE, PASSWORD, 'admin');
  renderApp(address);
  await screen.findByRole('list', { name: 'Mọi lộ trình' });
}

/** Opens the topic "Báo trễ" with these lessons. */
async function openTopic(
  lessons = [contentLesson('Xin thêm thời gian')],
  words: AdminWord[] = [],
) {
  const content = backendHasContent(lessons, words);
  await openContent(`/admin/content/${content.late.id}`);
  await screen.findByRole('region', { name: 'Báo trễ' });
  return content;
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = async (name: string | RegExp) => {
  await userEvent.click(button(name));
};

/** Picks an action in the menu of the part with this title. */
async function choose(title: string, action: string): Promise<void> {
  await press(`Thao tác với ${title}`);
  await userEvent.click(await screen.findByRole('menuitem', { name: action }));
}

async function write(label: string, text: string): Promise<void> {
  const field = screen.getByRole('textbox', { name: new RegExp(`^${label}`) });
  await userEvent.clear(field);
  if (text !== '') await userEvent.type(field, text);
}

/** What an alert says; Astryx keeps an empty one on the page for its fields. */
const findAlert = (text: string) =>
  screen.findByText((content) => content.startsWith(text), {
    selector: '[role="alert"], [role="alert"] *',
  });

const fileInput = () =>
  screen.getByLabelText(/^File bài học/, { selector: 'input' });

const lessonCard = (title: string) =>
  screen.findByRole('listitem', { name: title });

describe('Admin Content page: the tree', () => {
  it('unfolds a path and a stage to the topics, with how many lessons are out', async () => {
    backendHasContent([
      contentLesson('Xin thêm thời gian', { status: 'published' }),
      contentLesson('Hẹn lại'),
    ]);
    await openContent();

    await press('Công việc, đã xuất bản 1 trên 2 bài');
    await press(/^Phối hợp/);

    expect(
      screen.getByRole('link', { name: 'Báo trễ, đã xuất bản 1 trên 2 bài' }),
    ).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: /^Mục tiêu/ }));
    expect(
      await screen.findByRole('heading', { name: 'Mục tiêu' }),
    ).toBeVisible();
  });

  it('is reached from the menu by an Admin, and sends a Member away', async () => {
    backendHasContent([]);
    browserIsSignedInAs(ADA, PASSWORD);

    renderApp('/admin/content');

    expect(
      await screen.findByRole('heading', { name: 'Gia sư tiếng Anh của bạn' }),
    ).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Nội dung' })).toBeNull();
  });

  it('says that there is nothing yet, and when it cannot be loaded', async () => {
    let status = 500;
    backend.use(
      http.get('/api/admin/catalog', () =>
        status === 500
          ? new HttpResponse(null, { status })
          : HttpResponse.json({ paths: [] }),
      ),
    );
    browserIsSignedInAs(GRACE, PASSWORD, 'admin');
    renderApp('/admin/content');
    expect(await findAlert('Có lỗi.')).toBeVisible();

    status = 200;
    await press('Thử lại');

    expect(await screen.findByText(/^Chưa có bài nào/)).toBeVisible();
  });

  it('adds a path, and says what is wrong with it first', async () => {
    const { paths } = backendHasContent([]);
    await openContent();
    await press('Thêm lộ trình');
    await write('Tên', 'Du lịch');
    await write('Dành cho ai', 'Người hay đi xa');
    await write('Mã trong địa chỉ trang', 'Du lịch');

    await press('Lưu');
    expect(
      screen.getByRole('textbox', { name: 'Mã trong địa chỉ trang' }),
    ).toHaveAccessibleDescription(
      expect.stringContaining('Chỉ dùng chữ thường không dấu'),
    );

    await write('Mã trong địa chỉ trang', 'work');
    await press('Lưu');
    expect(await findAlert('Đã có lộ trình dùng mã này.')).toBeVisible();

    await write('Mã trong địa chỉ trang', 'du-lich');
    await press('Lưu');
    expect(
      await screen.findByRole('button', { name: /^Du lịch/ }),
    ).toBeVisible();
    expect(paths.at(-1)).toMatchObject({ slug: 'du-lich', kind: 'main' });
  });

  it('changes a path, adds a stage to it, and a topic to the stage', async () => {
    const { paths } = backendHasContent([]);
    await openContent();

    await choose('Nền tảng', 'Sửa');
    await write('Tên', 'Căn bản');
    await press('Lưu');
    await screen.findByRole('button', { name: /^Căn bản/ });
    await choose('Căn bản', 'Thêm chặng');
    await write('Tên', 'Chào hỏi');
    await write('Giới thiệu', 'Những câu đầu tiên.');
    await press('Lưu');
    await press(/^Căn bản/);
    await screen.findByRole('button', { name: /^Chào hỏi/ });
    await choose('Chào hỏi', 'Thêm chủ đề');
    await write('Tên', 'Làm quen');
    await press('Lưu');
    await press(/^Chào hỏi/);

    expect(
      await screen.findByRole('link', { name: /^Làm quen/ }),
    ).toBeVisible();
    expect(paths[0]).toMatchObject({
      slug: 'foundation',
      title: 'Căn bản',
      stages: [{ title: 'Chào hỏi', support: 1, topics: [{}] }],
    });
  });

  it('changes a stage and a topic', async () => {
    const { paths, late } = await openTopic();

    await choose('Phối hợp', 'Sửa');
    await write('Giới thiệu', 'Cùng làm một việc.');
    await press('Lưu');
    await choose('Báo trễ', 'Sửa');
    await write('Theo mục nào của sách', '');
    await press('Lưu');

    await screen.findByRole('region', { name: 'Báo trễ' });
    await expect
      .poll(() => screen.queryByText('Theo Business 1, mục 12'))
      .toBeNull();
    expect(late.reference).toBeUndefined();
    expect(paths[1]?.stages[0]).toMatchObject({
      intro: 'Cùng làm một việc.',
      support: 2,
    });
  });

  it('moves a part among its siblings', async () => {
    const { paths } = backendHasContent([]);
    await openContent();

    await choose('Công việc', 'Đưa lên');

    await expect
      .poll(() => paths.map(({ title }) => title))
      .toEqual(['Công việc', 'Nền tảng']);
    await choose('Công việc', 'Đưa xuống');
    await expect
      .poll(() => paths.map(({ title }) => title))
      .toEqual(['Nền tảng', 'Công việc']);
  });

  it('publishes all lessons of a part once it has said how many, and hides them', async () => {
    const { lessons } = backendHasContent([
      contentLesson('Xin thêm thời gian', { isReviewed: true }),
      contentLesson('Hẹn lại'),
    ]);
    await openContent();

    await choose('Công việc', 'Xuất bản tất cả');
    const asked = screen.getByRole('alertdialog', {
      name: 'Xuất bản lộ trình “Công việc”?',
    });
    expect(asked).toHaveTextContent('2 bài Nháp sẽ hiện với người học.');
    expect(asked).toHaveTextContent('1 bài chưa có giáo viên duyệt');
    expect(lessons[0]?.status).toBe('draft');
    await userEvent.click(
      within(asked).getByRole('button', { name: 'Xuất bản' }),
    );
    await screen.findByRole('button', { name: /đã xuất bản 2 trên 2 bài/ });

    await choose('Công việc', 'Ẩn tất cả');
    await press('Ẩn');
    await screen.findByRole('button', { name: /đã xuất bản 0 trên 2 bài/ });
  });

  it('deletes an empty topic, and says why it keeps one that is not', async () => {
    const { paths } = await openTopic();

    await choose('Báo trễ', 'Xoá');
    await press('Xoá hẳn');
    expect(
      await findAlert('Bên trong vẫn còn mục khác nên chưa xoá được.'),
    ).toBeVisible();

    await choose('Mục tiêu', 'Xoá');
    await press('Thôi');
    expect(screen.getByRole('link', { name: /^Mục tiêu/ })).toBeVisible();
    await choose('Mục tiêu', 'Xoá');
    await press('Xoá hẳn');
    await expect
      .poll(() => screen.queryByRole('link', { name: /^Mục tiêu/ }))
      .toBeNull();
    expect(paths[1]?.stages[0]?.topics).toHaveLength(1);
  });
});

describe('Admin Content page: the lessons of a topic', () => {
  it('shows each lesson with its state, and a way to try it', async () => {
    await openTopic([
      contentLesson('Xin thêm thời gian'),
      contentLesson('Gọi cho khách', {
        kind: 'role_play',
        role: { character: 'a customer', scene: 'You are on the phone.' },
        status: 'published',
        isReviewed: true,
      }),
    ]);

    const draft = within(await lessonCard('Xin thêm thời gian'));
    expect(draft.getByText('Nháp')).toBeVisible();
    expect(draft.getByText('Chưa duyệt')).toBeVisible();
    expect(draft.getByText('The report is late.')).toBeVisible();
    expect(
      draft.getByRole('link', { name: 'Học thử Xin thêm thời gian' }),
    ).toHaveAttribute('href', expect.stringMatching(/^\/\?lesson=/));
    const out = within(await lessonCard('Gọi cho khách'));
    expect(out.getByText('Nhập vai')).toBeVisible();
    expect(out.getByText('Đã xuất bản')).toBeVisible();
    expect(out.queryByText('Chưa duyệt')).toBeNull();
  });

  it('says so when there is no such topic', async () => {
    backendHasContent([]);

    await openContent('/admin/content/0190a5b0-9999-7000-8000-000000000000');

    expect(await findAlert('Không có chủ đề này.')).toBeVisible();
  });

  it('publishes one lesson, and hides it', async () => {
    const { lessons } = await openTopic();

    await press('Xuất bản Xin thêm thời gian');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Ẩn Xin thêm thời gian' }),
    );

    expect(
      await screen.findByRole('button', {
        name: 'Xuất bản Xin thêm thời gian',
      }),
    ).toBeVisible();
    expect(lessons[0]?.status).toBe('draft');
  });

  it('says so when a lesson cannot be published', async () => {
    await openTopic();
    backend.use(
      http.put(
        '/api/admin/catalog/status',
        () => new HttpResponse(null, { status: 500 }),
      ),
    );

    await press('Xuất bản Xin thêm thời gian');

    expect(await findAlert('Có lỗi. Hãy thử lại.')).toBeVisible();
  });

  it('keeps a lesson that Members had, and says to hide it', async () => {
    await openTopic();

    await choose('Xin thêm thời gian', 'Xoá');
    await press('Xoá hẳn');

    expect(
      await findAlert(
        'Bài đang xuất bản hoặc đã có người học nên không xoá được. Hãy ẩn bài.',
      ),
    ).toBeVisible();
  });

  it('writes a lesson: changes, moves, removes and adds sentences', async () => {
    const { lessons } = await openTopic();
    await press('Sửa Xin thêm thời gian');

    await write('Câu 1, tiếng Anh', 'The report is not ready.');
    await press('Đưa câu 1 xuống');
    await press('Xoá câu 3');
    await press('Thêm câu');
    await press('Lưu');
    expect(await findAlert('Chưa lưu được')).toBeVisible();
    for (const field of ['Câu 3, tiếng Anh', 'Câu 3, nghĩa']) {
      expect(
        screen.getByRole('textbox', { name: field }),
      ).toHaveAccessibleDescription('Không được để trống.');
    }

    await write('Câu 3, tiếng Anh', 'Can we move the deadline?');
    await write('Câu 3, nghĩa', 'Dời hạn được không?');
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Giáo viên đã duyệt' }),
    );
    await press('Lưu');

    expect(
      await screen.findByText('Đã lưu “Xin thêm thời gian”.'),
    ).toBeVisible();
    expect(lessons[0]?.isReviewed).toBe(true);
    expect(lessons[0]?.sentences.map(({ english }) => english)).toEqual([
      'I need one more day.',
      'The report is not ready.',
      'Can we move the deadline?',
    ]);
  });

  it('says which sentence other lessons have, and can change it here alone', async () => {
    const { lessons } = await openTopic([
      contentLesson('Xin thêm thời gian', {
        sentences: [
          contentSentence('The report is late.', 'Báo cáo bị trễ.', 3),
          contentSentence('I need one more day.', 'Thêm một ngày.', 2),
          contentSentence('I will send it.', 'Tôi sẽ gửi.'),
        ],
      }),
    ]);
    const [first, second] = lessons[0]?.sentences ?? [];
    await press('Sửa Xin thêm thời gian');
    expect(screen.getByText('Câu này đang dùng ở 3 bài.')).toBeVisible();
    expect(screen.getByText('Câu này đang dùng ở 2 bài.')).toBeVisible();
    const alone = (n: number) => ({
      name: new RegExp(`^Chỉ sửa câu ${String(n)} ở bài này`),
    });
    expect(screen.queryByRole('checkbox', alone(1))).toBeNull();

    await write('Câu 1, nghĩa', 'Báo cáo chưa xong.');
    await write('Câu 2, nghĩa', 'Cho tôi một ngày nữa.');
    await write('Câu 3, nghĩa', 'Tôi gửi sau.');
    expect(screen.queryByRole('checkbox', alone(3))).toBeNull();
    await userEvent.click(screen.getByRole('checkbox', alone(2)));
    await press('Lưu');

    await screen.findByText('Đã lưu “Xin thêm thời gian”.');
    const saved = lessons[0]?.sentences ?? [];
    expect(saved[0]).toEqual({ ...first, meaning: 'Báo cáo chưa xong.' });
    expect(saved[1]).toMatchObject({
      meaning: 'Cho tôi một ngày nữa.',
      lessonCount: 1,
    });
    expect(saved.map(({ id }) => id)).not.toContain(second.id);
  });

  it('says what a list lacks', async () => {
    await openTopic();
    await press('Sửa Xin thêm thời gian');

    await press('Xoá câu 1');
    await press('Lưu');

    expect(screen.getByText('Cần ít nhất 3 câu.')).toBeVisible();
  });

  it('says that saving a published lesson reaches Members', async () => {
    await openTopic([
      contentLesson('Xin thêm thời gian', { status: 'published' }),
    ]);

    await press('Sửa Xin thêm thời gian');

    expect(button('Lưu và cập nhật cho người học')).toBeVisible();
  });

  it('never overwrites what someone else saved meanwhile', async () => {
    const { lessons } = await openTopic();
    await press('Sửa Xin thêm thời gian');
    await write('Tên bài', 'Tên của tôi');
    Object.assign(lessons[0] ?? {}, {
      title: 'Tên của người khác',
      updatedAt: '2027-01-02T03:30:00.000Z',
    });

    await press('Lưu');
    expect(await findAlert('Bài này vừa được người khác sửa.')).toBeVisible();
    await lessonCard('Tên của người khác');
    await press('Tải bản mới');

    expect(screen.getByRole('textbox', { name: 'Tên bài' })).toHaveValue(
      'Tên của người khác',
    );
    await write('Tên bài', 'Tên chung');
    await press('Lưu');
    expect(await screen.findByText('Đã lưu “Tên chung”.')).toBeVisible();
  });

  it('drops what was written when the Admin gives up', async () => {
    const { lessons } = await openTopic();
    await press('Sửa Xin thêm thời gian');
    await write('Mục tiêu', 'Khác');
    const leaving = new Event('beforeunload', { cancelable: true });
    globalThis.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);

    await press('Bỏ thay đổi');

    expect(button('Sửa Xin thêm thời gian')).toBeVisible();
    expect(lessons[0]?.goal).toBe('Báo trễ và hẹn lại giờ xong.');
  });

  it('adds a role play', async () => {
    const { lessons } = await openTopic([]);
    await press('Thêm bài nhập vai');
    await write('Tên bài', 'Gọi cho khách');
    await write('Mục tiêu', 'Báo tin trễ.');
    for (const n of ['1', '2', '3']) {
      await write(`Câu ${n}, tiếng Anh`, `Sentence ${n}.`);
      await write(`Câu ${n}, nghĩa`, `Câu ${n}.`);
    }
    await press('Xoá câu 4');
    await write('Nhiệm vụ 1', 'Xin lỗi');
    await write('Nhiệm vụ 2', 'Hẹn lại');
    await write('Vai của gia sư', 'a customer');
    await write('Bối cảnh', 'You are on the phone.');

    await press('Thêm bài');

    expect(
      await screen.findByText('Đã thêm bài “Gọi cho khách”.'),
    ).toBeVisible();
    expect(await lessonCard('Gọi cho khách')).toBeVisible();
    expect(lessons[0]).toMatchObject({
      kind: 'role_play',
      role: { character: 'a customer', scene: 'You are on the phone.' },
      tasks: ['Xin lỗi', 'Hẹn lại'],
    });
  }, 15_000);

  it('closes a new lesson that is not wanted', async () => {
    await openTopic([]);
    await press('Thêm bài học');
    expect(
      screen.queryByRole('textbox', { name: /^Vai của gia sư/ }),
    ).toBeNull();

    await press('Đóng');

    expect(button('Thêm bài học')).toBeVisible();
  });
});

describe('Admin Content page: the words of a topic', () => {
  const card = (text: string) =>
    screen
      .getAllByRole('listitem')
      .find((item) => item.textContent.startsWith(text));

  it('adds a word, and says what is wrong with it first', async () => {
    const { late } = await openTopic();
    expect(screen.getByText('Chủ đề này chưa có từ nào.')).toBeVisible();
    await press('Thêm từ');
    await write('Tiếng Anh', 'deadline');
    await write('Câu ví dụ', 'The deadline is Friday.');

    await press('Lưu');
    for (const field of [/^Nghĩa$/, /^Nghĩa của câu ví dụ/]) {
      expect(
        screen.getByRole('textbox', { name: field }),
      ).toHaveAccessibleDescription('Không được để trống.');
    }

    await userEvent.type(
      screen.getByRole('textbox', { name: /^Nghĩa$/ }),
      'hạn chót',
    );
    await write('Nghĩa của câu ví dụ', 'Hạn chót là thứ Sáu.');
    await write('Phiên âm', 'ˈdedlaɪn');
    await press('Lưu');

    await expect.poll(() => card('deadline /ˈdedlaɪn/ danh từ')).toBeDefined();
    expect(late.words).toMatchObject([
      {
        english: 'deadline',
        meaning: 'hạn chót',
        ipa: 'ˈdedlaɪn',
        example: { meaning: 'Hạn chót là thứ Sáu.' },
      },
    ]);

    await press('Thêm từ');
    await write('Tiếng Anh', 'deadline');
    await userEvent.type(
      screen.getByRole('textbox', { name: /^Nghĩa$/ }),
      'hạn chót',
    );
    await press('Lưu');
    expect(
      await findAlert('Chủ đề này đã có từ đó với nghĩa đó.'),
    ).toBeVisible();
  });

  it('changes a word, and says which topics that reaches', async () => {
    const { late } = await openTopic(undefined, [
      contentWord('report', {
        ipa: 'rɪˈpɔːrt',
        example: { english: 'Read the report.', meaning: 'Đọc báo cáo đi.' },
        topicCount: 3,
      }),
    ]);
    expect(card('report')).toHaveTextContent('3 chủ đề');
    await press('Sửa từ report');
    expect(screen.getByText(/^Từ này có ở 3 chủ đề/)).toBeVisible();

    await write('Câu ví dụ', '');
    await write('Nghĩa của câu ví dụ', '');
    await write('Phiên âm', '');
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Giáo viên đã duyệt' }),
    );
    await press('Lưu');

    await expect.poll(() => late.words[0]?.isReviewed).toBe(true);
    expect(late.words[0]).not.toHaveProperty('ipa');
    expect(late.words[0]).not.toHaveProperty('example');
    await expect.poll(() => screen.queryByText('Read the report.')).toBeNull();
  });

  it('takes a word out once it has said what that does', async () => {
    const { late } = await openTopic(undefined, [
      contentWord('report', { topicCount: 2 }),
      contentWord('deadline'),
    ]);

    await press('Bỏ từ report');
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'Các chủ đề khác vẫn giữ từ này.',
    );
    await press('Thôi');
    await press('Bỏ từ deadline');
    expect(screen.getByRole('alertdialog')).toHaveTextContent(
      'nó sẽ bị xoá hẳn',
    );
    await press('Bỏ từ');

    await expect.poll(() => card('deadline')).toBeUndefined();
    expect(late.words.map(({ english }) => english)).toEqual(['report']);
  });
});

describe('Admin Content page: importing', () => {
  const file = (name: string, text: string) =>
    new File([text], name, { type: 'application/json' });

  async function chooseFiles(...files: File[]): Promise<void> {
    await press('Nhập bài từ file');
    await userEvent.upload(fileInput(), files);
  }

  it('shows what the files would add, then brings in the good ones', async () => {
    const { imported } = backendHasContent([]);
    await openContent();

    await chooseFiles(
      file('work.json', '{"name":"work"}'),
      file('bad.json', '{"problems":["12-a: Cần ít nhất 3 câu."]}'),
      file('notes.json', 'not json'),
    );

    expect(
      await screen.findByText(
        'Thêm 1 chặng, 2 chủ đề, 5 bài, 40 từ. Bỏ qua 3 bài đã có.',
      ),
    ).toBeVisible();
    expect(screen.getByText('12-a: Cần ít nhất 3 câu.')).toBeVisible();
    expect(screen.getByText('Đây không phải file JSON.')).toBeVisible();
    expect(imported).toEqual([]);

    await press('Nhập 1 file');

    expect(await screen.findByText(/^Đã nhập xong/)).toBeVisible();
    expect(imported).toEqual([{ name: 'work' }]);
    await press('Đóng');
    expect(screen.queryByText(/^Đã nhập xong/)).toBeNull();
  });

  it('turns away a file that is too large, and says when sending fails', async () => {
    backendHasContent([]);
    await openContent();
    let status = 413;
    backend.use(
      http.post(
        '/api/admin/catalog/import',
        () => new HttpResponse(null, { status }),
      ),
    );

    await chooseFiles(
      file('huge.json', ' '.repeat(2 * 1024 * 1024 + 1)),
      file('large.json', '{}'),
    );
    expect(await screen.findAllByText('File lớn hơn 2 MB.')).toHaveLength(2);

    status = 500;
    await userEvent.upload(fileInput(), [file('work.json', '{}')]);
    expect(
      await screen.findByText('Không gửi được file. Hãy thử lại.'),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Nhập \d+ file/ })).toBeNull();
  });
});
