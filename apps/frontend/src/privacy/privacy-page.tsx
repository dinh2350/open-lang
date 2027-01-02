import { Heading } from '@astryxdesign/core/Heading';
import { Link } from '@astryxdesign/core/Link';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { ReactNode } from 'react';
import { Page } from '../layout/page';

function Section({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <Stack gap={2}>
      <Heading level={2}>{title}</Heading>
      {children}
    </Stack>
  );
}

interface PrivacyPageProps {
  /** Where people write to about their data, when there is such an address. */
  readonly contactEmail: string | undefined;
}

/** What the app keeps and who gets it. Google and Meta link to this page. */
export function PrivacyPage({ contactEmail }: PrivacyPageProps) {
  return (
    <Page
      title="Quyền riêng tư"
      intro="Open Lang giữ gì về bạn, gửi cho ai, và cách xoá."
      width="narrow"
    >
      <Section title="Khi bạn đăng nhập">
        <Text as="p">
          Open Lang giữ email của bạn. Nếu bạn đặt mật khẩu, chúng tôi chỉ giữ
          mã băm, không đọc lại được mật khẩu. Nếu bạn vào bằng Google hoặc
          Facebook, chúng tôi chỉ nhận email và mã số tài khoản của bạn ở đó để
          nhận ra bạn lần sau. Chúng tôi không đăng gì và không xem danh bạ, bạn
          bè hay thư của bạn.
        </Text>
      </Section>
      <Section title="Khi bạn học">
        <Text as="p">
          Chúng tôi giữ lời thoại dạng chữ của buổi học, ghi chú, lỗi hay mắc,
          nhận xét và tiến độ, để bạn xem lại và để gia sư dạy tiếp. Phiên dịch
          và Ghi chép cũng giữ lời thoại và biên bản dạng chữ. Chúng tôi không
          lưu bản ghi âm.
        </Text>
      </Section>
      <Section title="Ai xử lý dữ liệu">
        <Text as="p">
          Giọng nói và lời thoại đi qua LiveKit và Google Gemini để gia sư nghe
          và trả lời. Với gói miễn phí, Google có thể dùng nội dung này để cải
          thiện sản phẩm của họ, nên bạn đừng nói điều bí mật. Ứng dụng chạy
          trên Vercel, Render, Neon và Upstash. Chúng tôi không bán dữ liệu và
          không chạy quảng cáo.
        </Text>
      </Section>
      <Section title="Xoá dữ liệu">
        <Text as="p">
          Muốn xoá tài khoản và mọi dữ liệu đi kèm, hãy{' '}
          {contactEmail === undefined ? (
            'nhắn cho người quản lý Open Lang'
          ) : (
            <>
              viết cho{' '}
              <Link href={`mailto:${contactEmail}`}>{contactEmail}</Link>
            </>
          )}
          , kèm email bạn dùng để đăng nhập.
        </Text>
      </Section>
    </Page>
  );
}
