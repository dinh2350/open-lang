/**
 * The lessons of the office path, written to be read and edited. A topic opens
 * with its id, then come its two lessons and who the tutor plays at its end,
 * each a block of its own:
 *
 *     # topic
 *     @id | title | goal
 *     English. = Its meaning. | V source            (word for word)
 *     English. = Its meaning. | A source | original (adapted)
 *     English. = Its meaning. | N source            (new, on what it teaches)
 *     * a task
 *     ? who the tutor plays | where
 *
 * The sources are in `office-sources.ts`. No English teacher has
 * reviewed the sentences yet.
 */
export const OFFICE_LESSON_TEXTS = `
# greetings

@greetings-first-meeting | Gặp lần đầu | Chào và giới thiệu tên với người mới gặp.
Hi there! I'm Anna. = Chào bạn! Mình là Anna. | V l7
Nice to meet you! = Rất vui được gặp bạn! | V l7
Where are you from? = Bạn từ đâu đến? | V l2
I am from a small town. = Mình đến từ một thị trấn nhỏ. | V l2
* Chào và nói tên của bạn
* Hỏi người kia từ đâu đến

@greetings-first-day | Ngày đầu đi làm | Xưng hô, tỏ ra vui và chào tạm biệt trong ngày đầu.
Please call me Caty. = Cứ gọi mình là Caty nhé. | V l7
I am excited! = Mình háo hức lắm! | V l7
I have to go now. = Giờ mình phải đi rồi. | V l2
Have a nice day at work! = Chúc bạn một ngày làm việc vui vẻ! | V l46
* Nói bạn muốn được gọi là gì
* Xin phép đi và chào tạm biệt

? a friendly new coworker in the elevator | It is the User's first day at the office.

# my-job

@my-job-ask | Hỏi về công việc | Hỏi người mới quen làm nghề gì, ở đâu, bao lâu rồi.
What do you do? = Bạn làm nghề gì? | V job
What kind of work do you do? = Bạn làm công việc gì? | V job
Where do you work? = Bạn làm ở đâu? | V job
How long have you been doing that? = Bạn làm việc đó bao lâu rồi? | V job
* Hỏi nghề của người mới quen
* Hỏi thêm một câu sau khi họ trả lời

@my-job-tell | Kể về công việc của mình | Nói nghề, nơi làm và việc bạn phụ trách.
I'm an accountant. = Mình là kế toán. | A job | I’m a teacher.
I work for a small company. = Mình làm cho một công ty nhỏ. | A patterns | I work for VOA.
I run a training program for new staff. = Mình phụ trách chương trình đào tạo nhân viên mới. | A job | I run an arts program for teenagers
What company do you work for? = Bạn làm cho công ty nào? | V job
* Nói nghề của bạn và nơi bạn làm
* Kể một việc bạn phụ trách

? a guest at a company party | They have just met the User and want to know about their work.

# asking-favours

@asking-favours-borrow | Mượn đồ | Mượn một món đồ và hẹn trả.
Sorry to bother you. = Xin lỗi đã làm phiền bạn. | V l46
Can I borrow your scissors? = Mình mượn kéo của bạn được không? | V l46
I will be very careful. = Mình sẽ rất cẩn thận. | V l46
I'll bring them back tomorrow. = Mai mình mang trả. | V l46
* Mượn đồng nghiệp một món đồ
* Hẹn khi nào trả

@asking-favours-help | Nhờ một việc | Nhờ giúp lịch sự, và vui vẻ khi bị từ chối.
Are you busy? = Bạn có bận không? | V l8
Could you help me with this? = Bạn giúp mình việc này được không? | V email1
Would you have time to help me? = Bạn có thời gian giúp mình không? | V email1
Thanks anyway! = Dù sao cũng cảm ơn bạn! | V l43
* Nhờ đồng nghiệp giúp một việc
* Đáp lại khi họ đang bận

? a busy but kind coworker | The User needs help with a report before lunch.

# office-chat

@office-chat-start | Bắt chuyện | Mở đầu câu chuyện bằng một đề tài an toàn.
What a beautiful day. = Hôm nay trời đẹp quá. | V appetizer
Did you have a nice weekend? = Cuối tuần của bạn vui không? | V weekend
What are your plans for the weekend? = Cuối tuần này bạn định làm gì? | V weekend
Do you want to get a coffee? = Bạn đi uống cà phê không? | V offer
* Bắt chuyện vào sáng thứ Hai
* Rủ đồng nghiệp đi cà phê

@office-chat-continue | Kéo dài câu chuyện | Hỏi tiếp để câu chuyện không bị cụt.
How was the food there? = Đồ ăn ở đó thế nào? | V continue
What was your favorite place there? = Bạn thích chỗ nào nhất ở đó? | V continue
I plan to see it soon. = Mình định sớm đi xem. | V continue
How about you? = Còn bạn thì sao? | V continue
* Hỏi tiếp về một chuyến đi
* Trả lời dài hơn "có" hoặc "không"

? a coworker who has just come back from a trip | Monday morning at the coffee machine.

# asking-again

@asking-again-repeat | Xin nhắc lại | Nói rằng bạn chưa hiểu và xin nói lại.
Would you please speak more slowly? = Bạn nói chậm hơn được không? | V tips
I don't understand that question. = Mình chưa hiểu câu hỏi đó. | V int2002
Could you say that again, please? = Bạn nói lại được không? | N ecd5
What do you mean? = Ý bạn là sao? | V l22
* Xin người kia nói chậm lại
* Nói bạn chưa hiểu chỗ nào

@asking-again-check | Hỏi lại cho chắc | Xác nhận điều vừa nghe và hỏi khéo một thông tin.
Did you say Thursday? = Bạn vừa nói thứ Năm à? | A tips | Did you say you want to order
Is that what she wants? = Đó là điều chị ấy muốn à? | V l41
Can you tell me where the meeting room is? = Bạn chỉ giúp mình phòng họp ở đâu được không? | A indirect | Can you tell me where MacDougal Street is?
Do you know if the meeting has started yet? = Bạn có biết buổi họp bắt đầu chưa? | A indirect | Do you know if the game has started yet?
* Nhắc lại một ngày hẹn để xác nhận
* Hỏi đường tới phòng họp

? a manager who speaks fast | They tell the User about a meeting: the day, the time and the room.

# polite-email

@polite-email-request | Nhờ việc qua email | Nhờ một việc mà vẫn để người kia dễ từ chối.
I'm sorry to bother you, but would you have time to review this report? = Xin lỗi đã làm phiền, bạn có thời gian xem giúp mình báo cáo này không? | V email2
Do you think you could meet me later next week? = Cuối tuần sau bạn gặp mình được không? | V email1
Would it be okay if we reschedule our lunch for next week? = Mình dời bữa trưa sang tuần sau được không? | V email2
I would really appreciate the favor. = Mình rất cảm kích nếu bạn giúp. | V email2
* Nhờ đồng nghiệp xem một tài liệu
* Xin dời hẹn và nêu lý do

@polite-email-open-close | Mở đầu và kết email | Nói lý do viết, rồi kết email lịch sự.
I am sending this email to get some more information about the job you advertised. = Tôi viết email này để hỏi thêm về công việc anh chị đăng tuyển. | V goodemail
If so, where can I send my information? = Nếu vậy, tôi gửi thông tin của mình tới đâu? | V goodemail
I really appreciate your help. = Tôi rất cảm ơn sự giúp đỡ của anh chị. | V email2
I look forward to your reply. = Tôi mong nhận được phản hồi của anh chị. | V email2
* Nói lý do bạn viết email
* Kết một email trang trọng

? a coworker who helps the User say an email aloud before sending it | The User must ask a manager they do not know well to review a report.

# handling-complaints

@handling-complaints-needs | Hỏi khách cần gì | Chào khách, hỏi rõ nhu cầu và hỏi thêm.
How can I assist you today? = Hôm nay tôi giúp gì được cho anh chị? | V hotel
May I ask the name of the product you want to order? = Cho tôi hỏi tên sản phẩm anh chị muốn đặt? | V tips
Are you looking for the button to order? = Anh chị đang tìm nút đặt hàng phải không? | V tips
Is there anything else I can help you with today? = Hôm nay anh chị còn cần tôi giúp gì nữa không? | A hotel | Is there anything else I can help you today, ma’am?
* Chào khách và hỏi họ cần gì
* Hỏi một câu để làm rõ

@handling-complaints-steps | Xử lý phàn nàn theo bốn bước | Đi đủ bốn bước: xin lỗi, xác nhận, nói cách xử lý, cảm ơn.
I'm so sorry about that. = Tôi rất xin lỗi về việc đó. | N bvc4
Let me make sure I understand the problem. = Để tôi chắc là mình hiểu đúng vấn đề. | N bvc4
I'll check it now and call you back today. = Tôi kiểm tra ngay và gọi lại cho anh chị trong hôm nay. | N bvc4
Thank you for letting us know. = Cảm ơn anh chị đã báo cho chúng tôi. | N bvc4
* Xin lỗi và nhắc lại vấn đề của khách
* Nói bạn sẽ làm gì tiếp theo

? an unhappy customer on the phone | Their order arrived two days late and one item is missing.

# presenting

@presenting-open | Mở đầu và dẫn ý | Nói chủ đề, số ý chính và chuyển ý.
Today, we will talk about our sales. = Hôm nay chúng ta sẽ nói về doanh số. | A indirect | In today’s program, we will talk about indirect questions.
I have three main points. = Tôi có ba ý chính. | N bvc5
Let's start with planning. = Ta bắt đầu với phần lập kế hoạch. | V present3
Let me give you an example. = Để tôi đưa một ví dụ. | N bvc5
* Mở đầu một bài nói về công việc của bạn
* Nói trước sẽ có mấy ý

@presenting-numbers | Nói về số liệu | Chỉ vào biểu đồ, nói xu hướng và kết bài.
If you look at this chart, you will see something good. = Nhìn vào biểu đồ này, mọi người sẽ thấy một tin tốt. | V l41
As you can see, income is expected to grow. = Như mọi người thấy, thu nhập dự kiến sẽ tăng. | V ebe
Our surveys show that customers want faster delivery. = Khảo sát của chúng tôi cho thấy khách muốn giao hàng nhanh hơn. | A ebe | Our surveys show that
Thank you for your time. = Cảm ơn mọi người đã dành thời gian. | V ebe
* Mô tả một biểu đồ tăng hoặc giảm
* Kết bài và cảm ơn

? a director who listens to the User's short talk and asks two questions | A five-minute talk about last month's results.

# job-interview

@job-interview-about-me | Nói về bản thân | Kể kinh nghiệm theo tình huống, việc đã làm và kết quả.
Thanks for the opportunity. = Cảm ơn anh chị đã cho tôi cơ hội này. | V l22
I'm good at asking questions. = Tôi giỏi đặt câu hỏi. | A l22 | you're good at asking questions
I have worked in accounting for five years. = Tôi làm kế toán được năm năm. | N ecd4
As a result, we finished the project early. = Nhờ vậy, chúng tôi xong dự án sớm. | N int2002
* Giới thiệu kinh nghiệm trong ba câu
* Kể một việc khó và kết quả

@job-interview-ask | Hỏi lại nhà tuyển dụng | Hỏi lại cuối buổi để cho thấy bạn quan tâm.
What are some of the objectives you would like accomplished in this job? = Anh chị muốn người làm vị trí này đạt những mục tiêu nào? | V int2002
What would you like to have done within the next two or three months? = Trong hai ba tháng tới anh chị muốn hoàn thành việc gì? | V int2002
Could you tell me more about the team? = Anh chị nói thêm về nhóm được không? | N ecd5
What happens after this interview? = Sau buổi phỏng vấn này sẽ thế nào ạ? | N ecd5
* Hỏi một câu về mục tiêu công việc
* Hỏi bước tiếp theo

? a friendly but direct hiring manager | A short interview for a job the User wants.
`;
