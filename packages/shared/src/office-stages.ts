/**
 * The stages of the office path, from basic to advanced, and their topics in
 * the order to learn them. A topic with no lessons in the catalog is still
 * being written.
 */
export const OFFICE_STAGES = [
  {
    id: 1,
    title: 'Nền tảng',
    intro: 'Chào hỏi, nói về mình và nhờ những việc nhỏ.',
    topics: [
      { id: 'greetings', title: 'Chào hỏi, giới thiệu' },
      { id: 'my-job', title: 'Nói về công việc, công ty' },
      { id: 'time', title: 'Giờ giấc, lịch hẹn' },
      { id: 'asking-favours', title: 'Nhờ giúp, xin phép' },
      { id: 'office-chat', title: 'Ăn trưa, chuyện phiếm' },
      { id: 'asking-again', title: 'Nghe không kịp, hỏi lại' },
    ],
  },
  {
    id: 2,
    title: 'Việc hằng ngày',
    intro: 'Nhắn tin, gọi điện, viết email và báo việc.',
    topics: [
      { id: 'messages', title: 'Nhắn tin với đồng nghiệp' },
      { id: 'phone-calls', title: 'Gọi điện' },
      { id: 'polite-email', title: 'Email lịch sự' },
      { id: 'progress-reports', title: 'Báo cáo tiến độ' },
      { id: 'time-off', title: 'Nghỉ phép, ốm, đi trễ' },
      { id: 'computer-trouble', title: 'Sự cố máy tính' },
    ],
  },
  {
    id: 3,
    title: 'Phối hợp',
    intro: 'Làm việc cùng nhóm, đón khách và xử lý phàn nàn.',
    topics: [
      { id: 'joining-meetings', title: 'Tham gia cuộc họp' },
      { id: 'online-meetings', title: 'Họp online' },
      { id: 'giving-instructions', title: 'Giao việc, hướng dẫn' },
      { id: 'deadlines', title: 'Hạn chót, ưu tiên' },
      { id: 'hosting-visitors', title: 'Đón khách, đi công tác' },
      { id: 'handling-complaints', title: 'Khách hàng, phàn nàn' },
    ],
  },
  {
    id: 4,
    title: 'Tự tin',
    intro: 'Trình bày, phỏng vấn và nói những chuyện khó.',
    topics: [
      { id: 'presenting', title: 'Trình bày số liệu' },
      { id: 'reviews', title: 'Góp ý, đánh giá 1-1' },
      { id: 'disagreeing', title: 'Bất đồng, từ chối' },
      { id: 'negotiating', title: 'Thương lượng' },
      { id: 'job-interview', title: 'Phỏng vấn, thăng tiến' },
      { id: 'leading-meetings', title: 'Điều hành cuộc họp' },
    ],
  },
] as const;

/** A stage of the office path: 1 is the most basic. */
export type Stage = (typeof OFFICE_STAGES)[number]['id'];
export type OfficeTopicId =
  (typeof OFFICE_STAGES)[number]['topics'][number]['id'];
