/**
 * The lessons of the catalog, written to be read and edited. A block per
 * lesson, blocks apart by a blank line:
 *
 *     @id | topic | title | goal
 *     ? who the tutor plays | where        (role plays only)
 *     An English sentence. = Its meaning.
 *     * a task
 */
export const LESSON_TEXTS = `
@meetings-progress | meetings | Báo tiến độ | Nói được việc đã xong, đang làm và đang vướng.
I finished the login page yesterday. = Hôm qua mình làm xong trang đăng nhập.
I'm working on the payment screen today. = Hôm nay mình đang làm màn hình thanh toán.
I'm blocked by a missing API key. = Mình đang bị vướng vì thiếu khoá API.
I should be done by Friday. = Chắc thứ Sáu mình xong.
* Kể một việc bạn đã xong hôm qua
* Nói một việc đang làm hôm nay
* Nói bạn đang vướng gì

@meetings-clarify | meetings | Hỏi lại cho rõ | Xin nhắc lại và xác nhận mình hiểu đúng.
Sorry, could you say that again? = Xin lỗi, bạn nói lại được không?
Do you mean we need to change the design? = Ý bạn là mình cần đổi thiết kế?
Just to make sure I understand, the deadline is Monday? = Để mình chắc là hiểu đúng, hạn là thứ Hai?
Could you give me an example? = Bạn cho mình một ví dụ được không?
* Xin người khác nói lại
* Nhắc lại ý chính để xác nhận

@meetings-opinion | meetings | Nêu ý kiến | Đưa ý kiến và không đồng ý một cách lịch sự.
I think we should test it first. = Mình nghĩ nên kiểm thử trước.
I see your point, but it might take too long. = Mình hiểu ý bạn, nhưng có thể mất quá nhiều thời gian.
How about we try a smaller version? = Hay là mình thử một bản nhỏ hơn?
That works for me. = Vậy ổn với mình.
* Đưa một đề xuất
* Không đồng ý mà vẫn lịch sự

@meetings-deadline | meetings | Bàn về hạn chót | Xin lùi hạn và nói rõ lý do.
Could we move the deadline to next week? = Mình lùi hạn sang tuần sau được không?
We need two more days to fix the bugs. = Bọn mình cần thêm hai ngày để sửa lỗi.
I can't promise that, but I'll try. = Mình không hứa được, nhưng sẽ cố.
What is the most urgent part? = Phần nào gấp nhất?
* Xin thêm thời gian và nêu lý do
* Hỏi phần nào cần làm trước

@chat-ask-help | work-chat | Nhờ giúp | Nhắn tin nhờ đồng nghiệp mà không làm phiền quá.
Do you have a minute to help me? = Bạn rảnh một phút giúp mình không?
I've tried restarting it, but it still fails. = Mình đã thử khởi động lại mà vẫn lỗi.
Could you take a look when you have time? = Khi nào rảnh bạn xem giúp mình nhé?
Thanks, that fixed it! = Cảm ơn, vậy là hết lỗi rồi!
* Mô tả vấn đề và điều đã thử
* Cảm ơn sau khi được giúp

@chat-update | work-chat | Báo tin ngắn | Gửi một cập nhật ngắn, rõ ràng.
Quick update: the build is green now. = Cập nhật nhanh: bản build đã qua.
I'll share the report this afternoon. = Chiều nay mình gửi báo cáo.
Just a heads-up, the server will restart at five. = Báo trước nhé, máy chủ khởi động lại lúc năm giờ.
Let me know if you have any questions. = Có gì thắc mắc bạn cứ hỏi.
* Báo một tin trong một câu
* Báo trước một việc sắp xảy ra

@chat-meeting-invite | work-chat | Hẹn gặp | Đề nghị giờ họp và đổi giờ.
Are you free at two tomorrow? = Hai giờ mai bạn rảnh không?
Can we reschedule to Thursday? = Mình dời sang thứ Năm được không?
I'll send you an invite. = Mình sẽ gửi lời mời cho bạn.
Sorry, I'm running a few minutes late. = Xin lỗi, mình đến trễ vài phút.
* Đề nghị một giờ họp
* Xin dời lịch

@chat-follow-up | work-chat | Nhắc lại việc | Hỏi lại một việc chưa được trả lời.
I just wanted to follow up on my last message. = Mình nhắn lại về tin trước nhé.
Did you get a chance to review it? = Bạn xem qua chưa?
No rush, but I need it by Friday. = Không gấp, nhưng mình cần trước thứ Sáu.
Thanks for getting back to me. = Cảm ơn bạn đã phản hồi.
* Nhắc một việc còn chờ
* Nói rõ khi nào bạn cần

@talk-weekend | small-talk | Cuối tuần | Hỏi và kể về cuối tuần.
How was your weekend? = Cuối tuần của bạn thế nào?
I mostly stayed home and rested. = Mình chủ yếu ở nhà nghỉ.
I went to a new coffee shop. = Mình đi một quán cà phê mới.
Do you have any plans for next weekend? = Cuối tuần tới bạn có kế hoạch gì không?
* Kể một việc bạn làm cuối tuần
* Hỏi lại người kia

@talk-lunch | small-talk | Ăn trưa | Rủ đi ăn và nói về món ăn.
Do you want to grab lunch? = Bạn đi ăn trưa không?
There is a good noodle place nearby. = Gần đây có quán bún ngon lắm.
I'm trying to eat less rice. = Mình đang cố ăn ít cơm.
It's my treat today. = Hôm nay mình mời.
* Rủ đồng nghiệp đi ăn
* Giới thiệu một quán

@talk-new-colleague | small-talk | Đồng nghiệp mới | Chào hỏi và giới thiệu công việc.
Nice to meet you. I'm on the mobile team. = Rất vui được gặp. Mình ở nhóm mobile.
How long have you been here? = Bạn làm ở đây bao lâu rồi?
I've worked here for two years. = Mình làm ở đây được hai năm.
Let me know if you need anything. = Cần gì cứ nói với mình nhé.
* Giới thiệu bạn làm gì
* Hỏi người mới một câu

@talk-leave | small-talk | Nghỉ phép | Nói về kỳ nghỉ sắp tới.
I'm taking a few days off next week. = Tuần sau mình nghỉ vài ngày.
We're going to Da Nang with my family. = Gia đình mình đi Đà Nẵng.
Who can cover for me while I am away? = Ai làm thay mình khi mình vắng?
Have a great trip! = Đi chơi vui nhé!
* Nói bạn nghỉ khi nào
* Nhờ người làm thay

@email-request | email | Xin thông tin | Viết và nói được lời xin thông tin lịch sự.
I'm writing to ask about the schedule. = Mình viết để hỏi về lịch.
Could you send me the latest version? = Bạn gửi mình bản mới nhất được không?
I'd appreciate a reply by Thursday. = Mong bạn phản hồi trước thứ Năm.
Please let me know if anything is unclear. = Có gì chưa rõ cứ báo mình.
* Xin một tài liệu và nêu hạn
* Kết thư lịch sự

@email-reply | email | Trả lời email | Trả lời rõ ràng và đúng hẹn.
Thanks for your email. = Cảm ơn email của bạn.
Please find the file attached. = Mình gửi file đính kèm.
I'll get back to you by tomorrow. = Mai mình trả lời bạn.
Sorry for the late reply. = Xin lỗi vì trả lời muộn.
* Trả lời một yêu cầu
* Xin lỗi vì chậm

@email-bad-news | email | Báo tin không vui | Báo trễ hạn hoặc lỗi mà vẫn giữ thiện cảm.
Unfortunately, we won't make the deadline. = Rất tiếc, bọn mình không kịp hạn.
The release has been delayed by two days. = Bản phát hành bị lùi hai ngày.
We are doing everything we can to fix it. = Bọn mình đang cố hết sức để sửa.
Thank you for your understanding. = Cảm ơn bạn đã thông cảm.
* Báo một việc bị trễ
* Nói bạn đang làm gì để khắc phục

@email-schedule | email | Sắp lịch qua email | Đề xuất và chốt giờ họp.
Would Tuesday morning work for you? = Sáng thứ Ba bạn có tiện không?
I'm available after three. = Mình rảnh sau ba giờ.
Let's confirm the meeting for Friday. = Mình chốt họp thứ Sáu nhé.
I've sent the calendar invite. = Mình đã gửi lời mời lịch.
* Đề xuất hai khung giờ
* Chốt một giờ

@presentation-open | presentation | Mở đầu | Chào và giới thiệu nội dung trình bày.
Good morning, everyone. = Chào buổi sáng mọi người.
Today I'd like to talk about our new feature. = Hôm nay mình nói về tính năng mới.
I'll cover three main points. = Mình sẽ nói ba ý chính.
Feel free to ask questions at the end. = Cuối buổi mọi người cứ hỏi.
* Mở đầu một bài trình bày
* Nói trước sẽ có mấy phần

@presentation-slides | presentation | Dẫn qua slide | Chuyển ý và chỉ vào số liệu.
Let's move on to the next slide. = Mình sang slide tiếp theo.
As you can see in this chart, usage is up. = Như biểu đồ, lượng dùng tăng.
This brings me to my second point. = Điều này dẫn tới ý thứ hai.
I'd like to highlight one number. = Mình muốn nhấn mạnh một con số.
* Mô tả một biểu đồ
* Chuyển sang ý tiếp theo

@presentation-questions | presentation | Trả lời câu hỏi | Nhận và trả lời câu hỏi khi trình bày.
That's a great question. = Câu hỏi hay đấy.
Let me check and get back to you. = Để mình kiểm tra rồi trả lời sau.
Could you repeat the question, please? = Bạn hỏi lại giúp mình được không?
Does that answer your question? = Vậy đã trả lời được chưa?
* Trả lời một câu khó
* Hẹn trả lời sau

@presentation-close | presentation | Kết bài | Tóm lại và kêu gọi bước tiếp theo.
To sum up, we're on track. = Tóm lại, bọn mình đúng tiến độ.
The next step is to test with users. = Bước tiếp theo là thử với người dùng.
We need your feedback by Monday. = Bọn mình cần góp ý trước thứ Hai.
Thank you for your time. = Cảm ơn mọi người đã dành thời gian.
* Tóm tắt trong hai câu
* Nêu việc cần làm tiếp

@interview-intro | interview | Giới thiệu bản thân | Nói ngắn gọn về mình khi phỏng vấn.
I've been a developer for four years. = Mình làm lập trình bốn năm.
Currently I work on a payment app. = Hiện mình làm ứng dụng thanh toán.
I mainly focus on the backend. = Mình chủ yếu làm backend.
I'm looking for a new challenge. = Mình muốn thử thách mới.
* Giới thiệu trong một phút
* Nói vì sao muốn đổi việc

@interview-experience | interview | Kể kinh nghiệm | Kể một việc đã làm: tình huống, hành động, kết quả.
We had a serious performance problem. = Bọn mình gặp vấn đề hiệu năng nghiêm trọng.
I was responsible for fixing it. = Mình chịu trách nhiệm sửa.
I added a cache and rewrote two queries. = Mình thêm cache và viết lại hai truy vấn.
As a result, pages loaded twice as fast. = Nhờ vậy trang tải nhanh gấp đôi.
* Kể một lỗi khó đã sửa
* Nêu kết quả bằng con số

@interview-strengths | interview | Điểm mạnh, điểm yếu | Trả lời câu hỏi về bản thân một cách thật.
One of my strengths is staying calm. = Một điểm mạnh của mình là bình tĩnh.
I sometimes spend too long on details. = Đôi khi mình sa đà vào chi tiết.
I'm working on that by setting time limits. = Mình đang sửa bằng cách đặt giới hạn thời gian.
My team would say I'm reliable. = Đồng đội sẽ nói mình đáng tin.
* Nêu một điểm mạnh kèm ví dụ
* Nêu một điểm yếu và cách sửa

@interview-questions | interview | Hỏi nhà tuyển dụng | Hỏi lại cuối buổi phỏng vấn.
What does a typical day look like? = Một ngày làm việc thường thế nào?
How big is the team? = Nhóm có bao nhiêu người?
What are the next steps? = Bước tiếp theo là gì?
Is remote work possible? = Có làm từ xa được không?
* Hỏi hai câu về nhóm
* Cảm ơn và chào

@customers-greet | customers | Đón khách hàng | Mở đầu cuộc gọi với khách.
Thanks for joining us today. = Cảm ơn anh chị đã tham gia.
Can you hear me clearly? = Anh chị nghe rõ không?
Let me share my screen. = Để mình chia sẻ màn hình.
What would you like to see first? = Anh chị muốn xem gì trước?
* Chào và kiểm tra âm thanh
* Hỏi khách muốn gì

@customers-needs | customers | Hỏi nhu cầu | Tìm hiểu khách cần gì.
Could you tell me more about the problem? = Anh chị nói rõ hơn về vấn đề được không?
How often does it happen? = Chuyện đó xảy ra thường xuyên không?
What would a good result look like? = Kết quả thế nào là tốt?
So you need it before the end of the month? = Vậy anh chị cần trước cuối tháng?
* Đặt ba câu hỏi
* Tóm lại nhu cầu

@customers-complaint | customers | Xử lý phàn nàn | Xin lỗi và đưa hướng giải quyết.
I'm very sorry about that. = Mình rất xin lỗi về việc đó.
I understand how frustrating this is. = Mình hiểu chuyện này bực thế nào.
We'll fix it by tonight. = Tối nay bọn mình sẽ sửa xong.
I'll keep you updated. = Mình sẽ cập nhật cho anh chị.
* Xin lỗi về một lỗi
* Hẹn thời gian sửa

@customers-estimate | customers | Báo giá và thời gian | Nói ước lượng mà không hứa quá.
It will take about two weeks. = Việc này mất khoảng hai tuần.
That's a rough estimate. = Đó là ước lượng thô.
It depends on how many screens you need. = Còn tuỳ anh chị cần bao nhiêu màn hình.
I'll send a detailed quote tomorrow. = Mai mình gửi báo giá chi tiết.
* Ước lượng một việc
* Nói điều kiện kèm theo

@feedback-give | feedback | Góp ý cho đồng nghiệp | Góp ý thẳng mà nhẹ nhàng.
I really like how you organized this. = Mình thích cách bạn sắp xếp.
One thing you could improve is the naming. = Một chỗ có thể cải thiện là cách đặt tên.
Have you considered splitting this function? = Bạn đã nghĩ tới tách hàm này chưa?
Overall, great work. = Nhìn chung làm tốt lắm.
* Khen một điểm cụ thể
* Đề nghị một thay đổi

@feedback-receive | feedback | Nhận góp ý | Nghe, hỏi lại và phản hồi.
Thanks for the feedback. = Cảm ơn góp ý của bạn.
Can you give me a specific example? = Bạn cho mình ví dụ cụ thể được không?
That makes sense, I'll change it. = Hợp lý, mình sẽ sửa.
I see it differently, and here is why. = Mình nhìn khác, lý do là thế này.
* Nhận một góp ý
* Giải thích khi không đồng ý

@feedback-review | feedback | Review code | Nói về một pull request.
I left a few comments on your pull request. = Mình để vài nhận xét ở pull request.
This could cause a problem with empty input. = Chỗ này có thể lỗi khi dữ liệu rỗng.
Could you add a test for that? = Bạn thêm test cho chỗ đó nhé?
Looks good to me now. = Giờ ổn rồi.
* Chỉ ra một rủi ro
* Duyệt sau khi sửa

@feedback-one-on-one | feedback | Nói chuyện 1-1 | Trao đổi với quản lý.
I'd like to talk about my workload. = Em muốn trao đổi về khối lượng việc.
I want to take on more responsibility. = Em muốn nhận thêm trách nhiệm.
What should I focus on next quarter? = Quý tới em nên tập trung gì?
I could use some help with priorities. = Em cần giúp sắp ưu tiên.
* Nêu một mong muốn
* Xin lời khuyên

@role-standup | role-play | Họp đứng | Báo cáo trong họp đứng khi bị hỏi dồn.
? a team lead running a stand-up | The sprint ends on Friday and the User's task is late.
Yesterday I worked on the login bug. = Hôm qua mình xử lý lỗi đăng nhập.
It's taking longer than I expected. = Việc này lâu hơn mình nghĩ.
I need help from someone on the API side. = Mình cần người bên API giúp.
I'll have an update by noon. = Trưa nay mình cập nhật.
* Báo việc đang trễ
* Xin người hỗ trợ

@role-client-call | role-play | Khách đổi ý | Từ chối hoặc thương lượng khi khách đổi yêu cầu.
? a client who wants a big new feature this week | The release is in three days. | man
I understand why you want this. = Mình hiểu vì sao anh chị muốn vậy.
We can't add it to this release safely. = Đợt này thêm vào không an toàn.
We could ship it two weeks later. = Bọn mình có thể phát hành sau hai tuần.
Which one matters more to you? = Cái nào quan trọng hơn với anh chị?
* Từ chối lịch sự
* Đề xuất phương án khác

@role-interview | role-play | Phỏng vấn thử | Trả lời một buổi phỏng vấn ngắn.
? a friendly but direct hiring manager | A thirty-minute interview for a senior developer role.
Thanks for the opportunity. = Cảm ơn đã cho em cơ hội.
In my last project, I led a team of three. = Ở dự án trước em dẫn nhóm ba người.
I learned a lot from that mistake. = Em học được nhiều từ lỗi đó.
I'd love to hear more about the role. = Em muốn nghe thêm về vị trí này.
* Kể một dự án
* Hỏi lại về vị trí

@role-coffee | role-play | Chuyện bên máy cà phê | Trò chuyện tự nhiên với sếp nước ngoài.
? a new manager from Australia, meeting the User at the coffee machine | The first week of the new manager. | man
So, how are you settling in? = Anh đã quen việc chưa?
It's been a busy week for us. = Tuần này bọn em bận lắm.
Is this your first time in Vietnam? = Đây là lần đầu anh tới Việt Nam?
I should get back to work, but it was nice chatting. = Em quay lại làm đây, nói chuyện vui lắm.
* Bắt chuyện
* Kết thúc câu chuyện tự nhiên

@ielts-hometown | ielts | Part 1: quê quán | Trả lời câu hỏi quen thuộc đủ ý.
I come from a small city near the coast. = Mình đến từ một thành phố nhỏ gần biển.
What I like most is the slow pace of life. = Mình thích nhất là nhịp sống chậm.
It has changed a lot in recent years. = Vài năm nay nó thay đổi nhiều.
I'd probably move back one day. = Có lẽ một ngày mình sẽ về.
* Trả lời mỗi câu bằng hai ý
* Thêm lý do

@ielts-describe | ielts | Part 2: mô tả | Nói liền một đến hai phút về một chủ đề.
I'd like to talk about a teacher I had. = Mình muốn kể về một người thầy.
The first time I met her was in grade ten. = Lần đầu gặp cô là năm lớp mười.
What made her special was her patience. = Điều đặc biệt ở cô là sự kiên nhẫn.
That's why I still remember her. = Đó là lý do mình vẫn nhớ cô.
* Nói một phút không ngừng
* Kết bằng cảm nghĩ

@ielts-opinion | ielts | Part 3: thảo luận | Nêu ý kiến và lý lẽ cho câu hỏi trừu tượng.
In my view, technology helps more than it harms. = Theo mình, công nghệ lợi nhiều hơn hại.
On the one hand, it saves time. = Một mặt, nó tiết kiệm thời gian.
On the other hand, it can be distracting. = Mặt khác, nó dễ gây xao nhãng.
It really depends on how we use it. = Còn tuỳ cách mình dùng.
* Nêu hai mặt
* Kết luận ý của bạn

@ielts-clarify | ielts | Câu giờ khi bí | Giữ lời khi chưa nghĩ ra.
That's an interesting question. = Câu hỏi thú vị.
Let me think about it for a moment. = Để mình nghĩ một chút.
I've never really thought about that. = Mình chưa thực sự nghĩ tới điều đó.
What I mean is that it takes time. = Ý mình là việc đó cần thời gian.
* Câu giờ một cách tự nhiên
* Diễn đạt lại ý
`;
