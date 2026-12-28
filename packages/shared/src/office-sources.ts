interface OfficeSource {
  readonly title: string;
  readonly url: string;
  /** Its licence is CC BY-SA: only what it teaches is used, never its words. */
  readonly shareAlike: boolean;
}

/** Where the sentences of the office path come from. */
export const OFFICE_SOURCES = {
  l7: {
    title: 'VOA bài 7',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-7-what-are-you-doing/3240468.html',
    shareAlike: false,
  },
  l2: {
    title: 'VOA bài 2',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-2-hello/3113733.html',
    shareAlike: false,
  },
  l8: {
    title: 'VOA bài 8',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-8-are-you-busy/3253185.html',
    shareAlike: false,
  },
  l41: {
    title: 'VOA bài 41',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-41-teamwork/3635015.html',
    shareAlike: false,
  },
  l43: {
    title: 'VOA bài 43',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-43-time-for-plan-b/3666458.html',
    shareAlike: false,
  },
  l46: {
    title: 'VOA bài 46',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-46-may-i-borrow-that/3723588.html',
    shareAlike: false,
  },
  l22: {
    title: 'VOA cấp 2, bài 2',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-2/3960471.html',
    shareAlike: false,
  },
  patterns: {
    title: 'VOA: tìm mẫu câu',
    url: 'https://learningenglish.voanews.com/a/3313410.html',
    shareAlike: false,
  },
  job: {
    title: 'VOA: hỏi về công việc',
    url: 'https://learningenglish.voanews.com/a/ask-a-teacher-asking-someone-about-their-job/4598657.html',
    shareAlike: false,
  },
  email1: {
    title: 'VOA: email lịch sự 1',
    url: 'https://learningenglish.voanews.com/a/making-polite-requests-in-email/6667153.html',
    shareAlike: false,
  },
  email2: {
    title: 'VOA: email lịch sự 2',
    url: 'https://learningenglish.voanews.com/a/making-polite-requests-in-email-part-2/6685275.html',
    shareAlike: false,
  },
  goodemail: {
    title: 'VOA: viết email tốt',
    url: 'https://learningenglish.voanews.com/a/how-to-write-a-good-email/5649722.html',
    shareAlike: false,
  },
  appetizer: {
    title: 'VOA: small talk',
    url: 'https://learningenglish.voanews.com/a/a-23-2005-11-01-voa2-83124357/117141.html',
    shareAlike: false,
  },
  weekend: {
    title: 'VOA: small talk 2',
    url: 'https://learningenglish.voanews.com/a/a-23-2007-10-02-voa2-83131712/117299.html',
    shareAlike: false,
  },
  offer: {
    title: 'VOA: mời trà, cà phê',
    url: 'https://learningenglish.voanews.com/a/offering-coffee-and-tea/7277846.html',
    shareAlike: false,
  },
  continue: {
    title: 'VOA: kéo dài câu chuyện',
    url: 'https://learningenglish.voanews.com/a/how-do-i-continue-a-conversation-in-english/5240355.html',
    shareAlike: false,
  },
  tips: {
    title: 'VOA: trò chuyện ở chỗ làm',
    url: 'https://learningenglish.voanews.com/a/tips-for-better-conversations-at-work/5726549.html',
    shareAlike: false,
  },
  int2002: {
    title: 'VOA: phỏng vấn',
    url: 'https://learningenglish.voanews.com/a/a-23-a-2002-07-10-3-1-83111027/117893.html',
    shareAlike: false,
  },
  indirect: {
    title: 'VOA: câu hỏi gián tiếp',
    url: 'https://learningenglish.voanews.com/a/do-you-know-what-an-indirect-question-is/4439120.html',
    shareAlike: false,
  },
  hotel: {
    title: 'VOA: tiếng Anh khách sạn',
    url: 'https://learningenglish.voanews.com/a/learn-english-for-a-job-in-hotels/4947339.html',
    shareAlike: false,
  },
  present3: {
    title: 'VOA: thuyết trình',
    url: 'https://learningenglish.voanews.com/a/three-tchniques-to-improve-your-presentations/3784054.html',
    shareAlike: false,
  },
  ebe: {
    title: 'FHI 360: Business and Entrepreneurship',
    url: 'https://s3.us-east-1.amazonaws.com/resources.aeeteacher.org/COP/EBE%20MOOC%20Module%20Packets/EBE%20Module%20Packet%20-%20Full.pdf',
    shareAlike: false,
  },
  bvc4: {
    title: 'Bow Valley chương 4',
    url: 'https://pressbooks.openeducationalberta.ca/in-the-workplace/chapter/speaking-4/',
    shareAlike: true,
  },
  bvc5: {
    title: 'Bow Valley chương 5',
    url: 'https://pressbooks.openeducationalberta.ca/in-the-workplace/chapter/speaking-5/',
    shareAlike: true,
  },
  ecd4: {
    title: 'Career Development phần 4',
    url: 'https://s3.us-east-1.amazonaws.com/resources.aeeteacher.org/COP/English%20for%20Career%20Development%20MOOC%20Module%20Packets/ECD%20Module%20Packet%20-%20Full.pdf',
    shareAlike: true,
  },
  ecd5: {
    title: 'Career Development phần 5',
    url: 'https://s3.us-east-1.amazonaws.com/resources.aeeteacher.org/COP/English%20for%20Career%20Development%20MOOC%20Module%20Packets/ECD%20Module%20Packet%20-%20Full.pdf',
    shareAlike: true,
  },
} as const satisfies Record<string, OfficeSource>;

export type OfficeSourceId = keyof typeof OFFICE_SOURCES;

/** The publishers of the sources, as their licences ask to be credited. */
export const OFFICE_CREDITS = [
  {
    name: 'VOA Learning English',
    url: 'https://learningenglish.voanews.com/',
    note: 'Nội dung thuộc phạm vi công cộng; một số câu được chỉnh vài từ.',
  },
  {
    name: 'English for Business and Entrepreneurship, FHI 360',
    url: OFFICE_SOURCES.ebe.url,
    note: 'Giấy phép CC BY 4.0; một số câu được chỉnh vài từ.',
  },
  {
    name: 'English for Career Development, Đại học Pennsylvania',
    url: OFFICE_SOURCES.ecd4.url,
    note: 'Chỉ tham khảo cách dạy, câu mẫu là viết mới.',
  },
  {
    name: 'In the Workplace, Bow Valley College',
    url: 'https://pressbooks.openeducationalberta.ca/in-the-workplace/',
    note: 'Chỉ tham khảo cách dạy, câu mẫu là viết mới.',
  },
] as const;
