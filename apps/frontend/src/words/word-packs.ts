/** A word and what it means in Vietnamese. */
export type PackWord = readonly [english: string, meaning: string];

export interface WordPack {
  readonly id: string;
  readonly title: string;
  readonly words: readonly PackWord[];
}

/** One pack per line: \`title: word=meaning; word=meaning\`. */
const PACK_TEXTS = `
Họp: agenda=chương trình họp; attendee=người dự họp; minutes=biên bản họp; postpone=hoãn lại; reschedule=dời lịch; action item=việc cần làm; follow up=theo dõi tiếp; wrap up=kết thúc; brainstorm=cùng nghĩ ý tưởng; consensus=sự đồng thuận; chair=chủ trì; adjourn=giải tán buổi họp; clarify=làm rõ; interrupt=ngắt lời; recap=tóm lại; stand-up=họp đứng; stakeholder=bên liên quan; raise=nêu ra; table=tạm gác; sync=trao đổi cho khớp
Tiến độ: deadline=hạn chót; milestone=mốc quan trọng; blocker=điều gây tắc; on track=đúng tiến độ; behind schedule=chậm tiến độ; estimate=ước lượng; scope=phạm vi; deliverable=sản phẩm bàn giao; priority=mức ưu tiên; backlog=việc tồn đọng; sprint=chu kỳ làm việc; roadmap=lộ trình; delay=sự trì hoãn; progress=tiến độ; complete=hoàn thành; assign=giao việc; handover=bàn giao; workload=khối lượng việc; capacity=sức làm được; launch=ra mắt
Phần mềm: bug=lỗi phần mềm; release=bản phát hành; deploy=triển khai; rollback=quay lại bản cũ; feature=tính năng; requirement=yêu cầu; repository=kho mã; branch=nhánh mã; merge=gộp mã; review=xem xét mã; refactor=viết lại cho gọn; test case=trường hợp kiểm thử; server=máy chủ; database=cơ sở dữ liệu; outage=sự cố ngừng chạy; latency=độ trễ; patch=bản vá; framework=bộ khung; endpoint=điểm truy cập; log=nhật ký hệ thống
Email: attachment=tệp đính kèm; recipient=người nhận; sender=người gửi; subject line=tiêu đề thư; forward=chuyển tiếp; reply all=trả lời tất cả; draft=bản nháp; signature=chữ ký; inbox=hộp thư đến; urgent=khẩn; regarding=về việc; enclosed=kèm theo; confirm=xác nhận; acknowledge=báo đã nhận; reminder=lời nhắc; notify=thông báo; request=yêu cầu; apologize=xin lỗi; appreciate=cảm kích; sincerely=trân trọng
Nhân sự: salary=lương; raise in pay=tăng lương; bonus=thưởng; leave=nghỉ phép; sick day=ngày nghỉ ốm; probation=thử việc; contract=hợp đồng; resign=xin nghỉ việc; hire=tuyển dụng; promotion=thăng chức; benefits=phúc lợi; overtime=làm thêm giờ; payslip=phiếu lương; onboarding=hội nhập nhân viên mới; appraisal=đánh giá năng lực; position=vị trí; colleague=đồng nghiệp; supervisor=người giám sát; internship=thực tập; notice period=thời gian báo trước
Khách hàng: client=khách hàng; quote=báo giá; invoice=hoá đơn; discount=giảm giá; refund=hoàn tiền; complaint=phàn nàn; warranty=bảo hành; support=hỗ trợ; negotiate=thương lượng; proposal=đề xuất; agreement=thoả thuận; budget=ngân sách; purchase=mua hàng; supplier=nhà cung cấp; demand=nhu cầu; satisfaction=sự hài lòng; feedback=phản hồi; renewal=gia hạn; subscription=gói đăng ký; lead=khách tiềm năng
Trình bày: slide=trang trình chiếu; chart=biểu đồ; figure=con số; trend=xu hướng; increase=tăng; decrease=giảm; summary=bản tóm tắt; highlight=nhấn mạnh; overview=tổng quan; conclusion=kết luận; audience=người nghe; handout=tài liệu phát tay; rehearse=tập trước; outline=dàn ý; compare=so sánh; average=trung bình; forecast=dự báo; insight=điều phát hiện; takeaway=điều đọng lại; visual=hình minh hoạ
Làm nhóm: collaborate=hợp tác; support a teammate=giúp đồng đội; delegate=uỷ quyền; coordinate=điều phối; mentor=người kèm cặp; initiative=sự chủ động; responsibility=trách nhiệm; conflict=mâu thuẫn; compromise=nhượng bộ đôi bên; trust=sự tin tưởng; accountable=chịu trách nhiệm; contribute=đóng góp; volunteer=xung phong; recognize=ghi nhận; encourage=động viên; disagree=không đồng ý; resolve=giải quyết; align=thống nhất hướng; escalate=báo lên cấp trên; transparent=minh bạch
Động từ hay dùng: figure out=tìm ra cách; carry out=thực hiện; set up=thiết lập; look into=xem xét kỹ; point out=chỉ ra; come up with=nghĩ ra; put off=trì hoãn; call off=huỷ bỏ; fill in=điền vào; hand in=nộp; take over=tiếp quản; catch up=cập nhật lại; reach out=liên hệ; sort out=xử lý xong; run into=gặp phải; go over=rà lại; turn down=từ chối; bring up=đề cập; keep up with=theo kịp; work around=tìm cách vòng qua
Tính từ công việc: efficient=hiệu quả; reliable=đáng tin; flexible=linh hoạt; thorough=kỹ lưỡng; proactive=chủ động; outdated=lỗi thời; feasible=khả thi; crucial=then chốt; tentative=tạm thời; consistent=nhất quán; accurate=chính xác; redundant=thừa; scalable=mở rộng được; straightforward=đơn giản rõ ràng; demanding=đòi hỏi cao; convenient=tiện lợi; available=rảnh hoặc có sẵn; pending=đang chờ; relevant=liên quan; overdue=quá hạn
`;

/** Common work words, twenty to a pack. */
export const WORD_PACKS: readonly WordPack[] = PACK_TEXTS.trim()
  .split('\n')
  .map((line, place) => {
    const [title = '', list = ''] = line.split(': ');
    return {
      id: `pack-${String(place + 1)}`,
      title,
      words: list.split('; ').map((pair) => {
        const [english = '', meaning = ''] = pair.split('=');
        return [english, meaning];
      }),
    };
  });
