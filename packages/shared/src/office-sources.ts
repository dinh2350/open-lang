interface OfficeSource {
  readonly title: string;
  readonly url: string;
}

/** Where the sentences of the office path come from. */
export const OFFICE_SOURCES = {
  l7: {
    title: 'VOA bài 7',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-7-what-are-you-doing/3240468.html',
  },
  l2: {
    title: 'VOA bài 2',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-2-hello/3113733.html',
  },
  l8: {
    title: 'VOA bài 8',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-8-are-you-busy/3253185.html',
  },
  l41: {
    title: 'VOA bài 41',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-41-teamwork/3635015.html',
  },
  l43: {
    title: 'VOA bài 43',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-43-time-for-plan-b/3666458.html',
  },
  l46: {
    title: 'VOA bài 46',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-46-may-i-borrow-that/3723588.html',
  },
  l22: {
    title: 'VOA cấp 2, bài 2',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-2/3960471.html',
  },
  patterns: {
    title: 'VOA: tìm mẫu câu',
    url: 'https://learningenglish.voanews.com/a/3313410.html',
  },
  job: {
    title: 'VOA: hỏi về công việc',
    url: 'https://learningenglish.voanews.com/a/ask-a-teacher-asking-someone-about-their-job/4598657.html',
  },
  email1: {
    title: 'VOA: email lịch sự 1',
    url: 'https://learningenglish.voanews.com/a/making-polite-requests-in-email/6667153.html',
  },
  email2: {
    title: 'VOA: email lịch sự 2',
    url: 'https://learningenglish.voanews.com/a/making-polite-requests-in-email-part-2/6685275.html',
  },
  goodemail: {
    title: 'VOA: viết email tốt',
    url: 'https://learningenglish.voanews.com/a/how-to-write-a-good-email/5649722.html',
  },
  appetizer: {
    title: 'VOA: small talk',
    url: 'https://learningenglish.voanews.com/a/a-23-2005-11-01-voa2-83124357/117141.html',
  },
  weekend: {
    title: 'VOA: small talk 2',
    url: 'https://learningenglish.voanews.com/a/a-23-2007-10-02-voa2-83131712/117299.html',
  },
  offer: {
    title: 'VOA: mời trà, cà phê',
    url: 'https://learningenglish.voanews.com/a/offering-coffee-and-tea/7277846.html',
  },
  continue: {
    title: 'VOA: kéo dài câu chuyện',
    url: 'https://learningenglish.voanews.com/a/how-do-i-continue-a-conversation-in-english/5240355.html',
  },
  tips: {
    title: 'VOA: trò chuyện ở chỗ làm',
    url: 'https://learningenglish.voanews.com/a/tips-for-better-conversations-at-work/5726549.html',
  },
  int2002: {
    title: 'VOA: phỏng vấn',
    url: 'https://learningenglish.voanews.com/a/a-23-a-2002-07-10-3-1-83111027/117893.html',
  },
  indirect: {
    title: 'VOA: câu hỏi gián tiếp',
    url: 'https://learningenglish.voanews.com/a/do-you-know-what-an-indirect-question-is/4439120.html',
  },
  hotel: {
    title: 'VOA: tiếng Anh khách sạn',
    url: 'https://learningenglish.voanews.com/a/learn-english-for-a-job-in-hotels/4947339.html',
  },
  present3: {
    title: 'VOA: thuyết trình',
    url: 'https://learningenglish.voanews.com/a/three-tchniques-to-improve-your-presentations/3784054.html',
  },
  ebe: {
    title: 'FHI 360: Business and Entrepreneurship',
    url: 'https://s3.us-east-1.amazonaws.com/resources.aeeteacher.org/COP/EBE%20MOOC%20Module%20Packets/EBE%20Module%20Packet%20-%20Full.pdf',
  },
  l10: {
    title: 'VOA bài 10',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-10-visit-to-peru/4079037.html',
  },
  l17: {
    title: 'VOA bài 17',
    url: 'https://learningenglish.voanews.com/a/are-you-free-on-friday-lets-learn-english/3355785.html',
  },
  l18: {
    title: 'VOA bài 18',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-18-she-always-does-that/3357748.html',
  },
  l19: {
    title: 'VOA bài 19',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-19-when-do-you-start/3357760.html',
  },
  l20: {
    title: 'VOA bài 20',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-20-what-can-you-do/3384429.html',
  },
  l21: {
    title: 'VOA bài 21',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-21-can-you-come-to-the-party/3406732.html',
  },
  l23: {
    title: 'VOA bài 23',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-23-what-do-you-want/3413753.html',
  },
  l27: {
    title: 'VOA bài 27',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-27-i-cant-come-in/3457316.html',
  },
  l28: {
    title: 'VOA bài 28',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-28-i-passed-it/3487865.html',
  },
  l29: {
    title: 'VOA bài 29',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-29-a-long-time-ago/3509519.html',
  },
  l32: {
    title: 'VOA bài 32',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-32-welcome-treehouse/3547306.html',
  },
  l35: {
    title: 'VOA bài 35',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-35-lets-make-dinner/3571922.html',
  },
  l36: {
    title: 'VOA bài 36',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-36-i-can-fix-this/3568962.html',
  },
  l37: {
    title: 'VOA bài 37',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-37-lets-agree-to-disagree/3574029.html',
  },
  l38: {
    title: 'VOA bài 38',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-38-shes-my-best-friend/3591967.html',
  },
  l50: {
    title: 'VOA bài 50',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-50-back-to-school/3771173.html',
  },
  l51: {
    title: 'VOA bài 51',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-lesson-51-a-good-habit/3773577.html',
  },
  u1: {
    title: 'VOA cấp 2, bài 1',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson1/3960391.html',
  },
  u3: {
    title: 'VOA cấp 2, bài 3',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-3/4027340.html',
  },
  u4: {
    title: 'VOA cấp 2, bài 4',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-4-run-away-with-the-circus/4034187.html',
  },
  u8: {
    title: 'VOA cấp 2, bài 8',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-8-best-barbecue/4073994.html',
  },
  ubreak: {
    title: 'VOA cấp 2, bài 15',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-15-before-after/4159057.html',
  },
  u17: {
    title: 'VOA cấp 2, bài 17',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-17/4220576.html',
  },
  u22: {
    title: 'VOA cấp 2, bài 22',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-22/4283017.html',
  },
  u23: {
    title: 'VOA cấp 2, bài 23',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-23/4287922.html',
  },
  u25: {
    title: 'VOA cấp 2, bài 25',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-25/4322773.html',
  },
  u26: {
    title: 'VOA cấp 2, bài 26',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-26/4350607.html',
  },
  u28: {
    title: 'VOA cấp 2, bài 28',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-28/4396849.html',
  },
  u29: {
    title: 'VOA cấp 2, bài 29',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson-29/4423736.html',
  },
  ureview: {
    title: 'VOA cấp 2, ôn bài 11-15',
    url: 'https://learningenglish.voanews.com/a/lets-learn-english-level-2-review-of-lessons-11-15/4181693.html',
  },
  byprep: {
    title: 'VOA: giới từ "by"',
    url: 'https://learningenglish.voanews.com/a/ask-a-teacher-the-preposition-by-/4679963.html',
  },
  tipsemail: {
    title: 'VOA: mẹo viết email',
    url: 'https://learningenglish.voanews.com/a/tips-for-email/3842882.html',
  },
  clarify: {
    title: 'VOA: hỏi cho rõ',
    url: 'https://learningenglish.voanews.com/a/how-to-ask-for-clarification/4726030.html',
  },
  interrupt: {
    title: 'VOA: ngắt lời lịch sự',
    url: 'https://learningenglish.voanews.com/a/how-to-interrupt-someone-in-a-nice-way/4735900.html',
  },
  phone: {
    title: 'VOA: gọi điện',
    url: 'https://learningenglish.voanews.com/a/modal-verbs-and-phone-calls/6454154.html',
  },
  sorry: {
    title: 'VOA: sorry và excuse me',
    url: 'https://learningenglish.voanews.com/a/ask-a-teacher-sorry-and-excuse-me/4707465.html',
  },
  complain: {
    title: 'VOA: phàn nàn lịch sự',
    url: 'https://learningenglish.voanews.com/a/how-to-make-a-complaint-in-english/4657004.html',
  },
  headsup: {
    title: 'VOA: heads-up',
    url: 'https://learningenglish.voanews.com/a/is-heads-up-too-informal-/5568793.html',
  },
  until: {
    title: 'VOA: until',
    url: 'https://learningenglish.voanews.com/a/the-difference-between-up-to-until-and-till/5782497.html',
  },
  well: {
    title: 'VOA: well và good',
    url: 'https://learningenglish.voanews.com/a/ask-a-teacher-well-and-good/4660263.html',
  },
  permission: {
    title: 'VOA: xin phép',
    url: 'https://learningenglish.voanews.com/a/everyday-grammar-modals-permission-can-may/2877141.html',
  },
  surprised: {
    title: 'VOA: không bất ngờ',
    url: 'https://learningenglish.voanews.com/a/how-to-say-i-m-not-surprised-/5117391.html',
  },
  could: {
    title: 'VOA: could have, should have',
    url: 'https://learningenglish.voanews.com/a/everyday-grammar-could-have-should-have-would-have/3391128.html',
  },
  would: {
    title: 'VOA: cách dùng would',
    url: 'https://learningenglish.voanews.com/a/would-you-like-to-know-more-about-would-/4469136.html',
  },
  techverbs: {
    title: 'VOA: cụm từ về máy tính',
    url: 'https://learningenglish.voanews.com/a/phrasal-verbs-to-help-you-with-technology/3085650.html',
  },
  offverbs: {
    title: 'VOA: cụm từ với off',
    url: 'https://learningenglish.voanews.com/a/common-phrasal-verbs-with-off-/5745393.html',
  },
  separable: {
    title: 'VOA: cụm động từ',
    url: 'https://learningenglish.voanews.com/a/learn-10-useul-separable-phrasal-verbs/3628393.html',
  },
  opinions: {
    title: 'VOA: nêu ý kiến',
    url: 'https://learningenglish.voanews.com/a/how-to-express-your-opinions-in-english/4755937.html',
  },
  guests: {
    title: 'VOA: mời khách',
    url: 'https://learningenglish.voanews.com/a/grammar-for-guests/7107076.html',
  },
  recommend: {
    title: 'VOA: gợi ý',
    url: 'https://learningenglish.voanews.com/a/grammar-and-recommendations-/7155122.html',
  },
  prefer: {
    title: 'VOA: nói sở thích',
    url: 'https://learningenglish.voanews.com/a/how-to-talk-about-preferences/4605975.html',
  },
  compliment: {
    title: 'VOA: khen',
    url: 'https://learningenglish.voanews.com/a/giving-and-receiving-compliments/4765785.html',
  },
  differ: {
    title: 'VOA: không đồng ý',
    url: 'https://learningenglish.voanews.com/a/beg-to-differ-and-other-expressions-of-disagreement-/6581107.html',
  },
  sayno: {
    title: 'VOA: từ chối lịch sự',
    url: 'https://learningenglish.voanews.com/a/saying-no-politely/5701876.html',
  },
  price: {
    title: 'VOA: trả giá',
    url: 'https://learningenglish.voanews.com/a/grammar-and-the-economy-negotiations/7145357.html',
  },
  anyway: {
    title: 'VOA: anyway',
    url: 'https://learningenglish.voanews.com/a/disagreements-in-everyday-conversation-part-two/3735498.html',
  },
  goodbye: {
    title: 'VOA: chào đồng nghiệp',
    url: 'https://learningenglish.voanews.com/a/how-do-you-say-goodbye-to-a-coworker-/4908017.html',
  },
  callphone: {
    title: 'VOA: call, phone và ring',
    url: 'https://learningenglish.voanews.com/a/ask-a-teacher-what-is-the-difference-between-call-phone-and-ring-/4886824.html',
  },
  apology: {
    title: 'VOA: xin lỗi',
    url: 'https://learningenglish.voanews.com/a/apologies-and-prepositions/5843179.html',
  },
  thanking: {
    title: 'VOA: cảm ơn',
    url: 'https://learningenglish.voanews.com/a/thanking-you-in-so-many-ways/5203559.html',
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
    name: 'In the Workplace, Bow Valley College',
    url: 'https://pressbooks.openeducationalberta.ca/in-the-workplace/',
    note: 'Chỉ tham khảo bốn bước xử lý phàn nàn, không chép câu nào.',
  },
] as const;
