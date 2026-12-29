/**
 * The lessons of the office path, written to be read and edited. A topic opens
 * with its id, then come its two lessons and who the tutor plays at its end,
 * each a block of its own:
 *
 *     # topic
 *     @id | title | goal
 *     English. = Its meaning. | V source            (word for word)
 *     English. = Its meaning. | A source | original (adapted)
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

# time

@time-arrange | Tìm giờ rảnh | Hỏi người kia rảnh lúc nào và nói bạn rảnh hay bận.
Can we meet on Monday? = Thứ Hai mình gặp nhau được không? | V indirect
Are you free anytime next week? = Tuần sau có lúc nào bạn rảnh không? | V tipsemail
I'm not busy right now. = Giờ mình không bận. | V l21
Sorry but I'm busy that day. = Xin lỗi, hôm đó mình bận rồi. | V u26
* Hẹn gặp đồng nghiệp vào một ngày
* Nói bạn bận và đề nghị ngày khác

@time-on-time | Đúng giờ hẹn | Hỏi giờ, nhắc giờ hẹn và giờ cần có mặt.
What time is it now? = Bây giờ là mấy giờ? | V l23
Your appointment is at 1:00. = Lịch hẹn của bạn là lúc 1 giờ. | V byprep
Please arrive by 12:45. = Bạn đến trước 12 giờ 45 nhé. | V byprep
I'll see you at the meeting. = Hẹn gặp bạn ở buổi họp. | V u1
* Hỏi giờ hiện tại
* Báo cho người kia giờ hẹn và giờ nên đến

? a coworker with a full calendar | They and the User must find a time to meet this week.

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
Do you have any plans for the weekend? = Cuối tuần này bạn có kế hoạch gì không? | V weekend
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
Could you say it in another way? = Bạn nói lại theo cách khác được không? | V clarify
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

# messages

@messages-ask | Nhắn hỏi nhanh | Mở lời ngắn gọn, nói việc cần và hẹn gửi thông tin.
Are you busy now? = Giờ bạn có bận không? | V l17
I have a quick question. = Mình hỏi nhanh một câu. | V interrupt
Let's call a meeting for tomorrow afternoon. = Chiều mai mình họp nhé. | V callphone
I will send you that information as soon as I can go online. = Có mạng là mình gửi bạn thông tin đó ngay. | V techverbs
* Mở lời trước khi hỏi một việc
* Hẹn khi nào bạn gửi thông tin

@messages-reply | Trả lời tin nhắn | Trả lời ngắn, báo khi nào bạn quay lại và cảm ơn.
I didn't get that message. = Mình chưa nhận được tin nhắn đó. | V u3
I'll be back in 15 minutes. = 15 phút nữa mình quay lại. | V l23
Thanks for clarifying. = Cảm ơn bạn đã nói rõ. | V clarify
Let's catch up next week! = Tuần sau mình gặp nói chuyện nhé! | V guests
* Báo bạn chưa nhận được tin nhắn
* Nói bao lâu nữa bạn quay lại

? a coworker in another office | They and the User talk as if they were sending short messages; each turn is one or two sentences.

# phone-calls

@phone-calls-make | Gọi đi | Xưng tên, xin gặp một người và nhờ chuyển máy.
This is Anna. = Tôi là Anna. | V l27
Could I please speak with the manager? = Cho tôi nói chuyện với quản lý được không? | V complain
Could you please transfer me to Dr. Smith's office? = Anh chị nối máy giúp tôi tới văn phòng của bác sĩ Smith được không? | V phone
How can I help you? = Tôi giúp gì được cho anh chị? | V l27
* Gọi tới một công ty và xưng tên
* Xin gặp một người hoặc nhờ chuyển máy

@phone-calls-pause | Báo có điện thoại, gọi lại | Báo có cuộc gọi, xin phép ra ngoài và hẹn gọi lại.
There's a phone call for you on line 1. = Có điện thoại cho bạn ở máy số 1. | V interrupt
Excuse me for a minute. I need to make a phone call. = Xin phép một phút. Mình cần gọi điện. | V sorry
My phone is dying. = Điện thoại của mình sắp hết pin. | V u25
I'm going to have to call you back. = Chắc mình phải gọi lại cho bạn sau. | V u25
* Báo cho đồng nghiệp có điện thoại
* Dừng một cuộc gọi và hẹn gọi lại

? a receptionist at another company | The User calls to speak with a manager who may be out.

# polite-email

@polite-email-request | Nhờ việc qua email | Nhờ một việc mà vẫn để người kia dễ từ chối.
I'm sorry to bother you, but would you have time to review this report? = Xin lỗi đã làm phiền, bạn có thời gian xem giúp mình báo cáo này không? | V email2
Do you think you could meet me later next week? = Nửa cuối tuần sau bạn gặp mình được không? | V email1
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

# progress-reports

@progress-reports-status | Xong tới đâu rồi | Hỏi việc đã xong chưa và nói bạn còn bao lâu nữa.
Did you finish the report? = Bạn làm xong báo cáo chưa? | V indirect
I'm almost finished. = Mình sắp xong rồi. | V email2
I'm hoping to finish in about an hour. = Mình mong khoảng một tiếng nữa là xong. | V l10
I still have work to do! = Mình vẫn còn việc phải làm! | V l29
* Hỏi đồng nghiệp đã xong việc chưa
* Nói bạn còn bao lâu nữa

@progress-reports-news | Tin tốt và tin xấu | Báo có vấn đề, rồi nói bạn định làm gì.
I have good news and I have bad news. = Mình có tin tốt và tin xấu. | V l19
I think something is wrong. = Mình nghĩ có gì đó không ổn. | V u23
I have a plan. = Mình có kế hoạch rồi. | V l36
I can fix this. = Mình sửa được việc này. | V l35
* Báo một tin tốt và một tin xấu
* Nói cách bạn sẽ xử lý

? a manager who wants a short update | The User's report is due today and one part of it is late.

# time-off

@time-off-sick | Báo ốm | Báo bạn không đi làm được và nói lý do.
I can't come to work today. = Hôm nay tôi không đi làm được. | V l27
I do not feel well. = Tôi thấy không khỏe. | V well
I think I should see a doctor. = Tôi nghĩ mình nên đi khám. | V well
I'm sorry to hear that. = Nghe vậy tôi rất tiếc. | V l27
* Gọi cho sếp và báo bạn ốm
* Đáp lại khi đồng nghiệp báo ốm

@time-off-late | Đi trễ, về sớm | Xin lỗi vì trễ, xin về sớm và chúc người sắp nghỉ.
I'm sorry that I'm late for work. = Xin lỗi, tôi đi làm trễ. | V could
The bus is late, so I can't make it to the meeting on time. = Xe buýt trễ nên tôi không kịp giờ họp. | V surprised
May I leave early? = Tôi về sớm được không? | V permission
Enjoy your time off. = Chúc bạn nghỉ vui nhé. | V goodbye
* Xin lỗi vì đi trễ và nói lý do
* Xin về sớm một hôm

? a caring but busy manager | The User calls in the morning because they cannot come to work.

# computer-trouble

@computer-trouble-report | Báo máy bị lỗi | Nói máy bị gì, bạn đã thử gì và nhờ giúp.
Can you help me? = Bạn giúp mình được không? | V l20
I tried several times but the program wouldn't open. = Mình thử mấy lần mà chương trình không mở được. | V would
The videos you emailed me wouldn't open. = Mấy video bạn gửi qua email mình không mở được. | V would
Wait a second, my computer is booting up. = Chờ chút, máy tính của mình đang khởi động. | V techverbs
* Tả một lỗi trên máy của bạn
* Nói bạn đã thử những gì

@computer-trouble-advice | Dùng máy cho đúng | Chỉ chỗ cắm máy, dặn sao lưu và nói về mật khẩu.
Plug in your laptop over there. = Bạn cắm sạc laptop ở đằng kia nhé. | V techverbs
Be sure you back up your files before you change systems. = Nhớ sao lưu tệp trước khi đổi hệ thống. | V techverbs
It takes too much time to key in that long password. = Gõ cái mật khẩu dài đó mất nhiều thời gian quá. | V techverbs
I'm going to shut down the computer for today. = Hôm nay mình tắt máy đây. | V techverbs
* Dặn đồng nghiệp sao lưu tệp
* Nói một điều phiền khi dùng máy

? a patient IT support person | A program on the User's computer will not open and a meeting starts soon.

# joining-meetings

@joining-meetings-speak-up | Xin nói trong cuộc họp | Ngắt lời lịch sự để hỏi hoặc thêm ý.
Sorry to interrupt but may I ask a question? = Xin lỗi đã ngắt lời, cho tôi hỏi một câu được không? | V interrupt
Excuse me, but may I jump in here? = Xin lỗi, cho tôi nói xen vào một chút được không? | V interrupt
Can I add something here? = Tôi thêm một ý ở đây được không? | V interrupt
I have an idea. = Tôi có một ý. | V l18
* Ngắt lời lịch sự để hỏi một câu
* Thêm một ý vào điều người khác vừa nói

@joining-meetings-respond | Hỏi và đáp ý kiến | Hỏi người khác nghĩ gì, đồng ý và nhắc lại cho đúng.
So, what do you think of my project? = Vậy anh chị thấy dự án của tôi thế nào? | V u8
That's a good point. = Ý đó hay đấy. | V l37
I couldn't agree more. = Tôi hoàn toàn đồng ý. | V opinions
Let me see if I understood you correctly. = Để tôi xem mình hiểu đúng ý anh chị chưa. | V clarify
* Hỏi ý kiến một người trong cuộc họp
* Đồng ý và nói vì sao

? a team leader who talks a lot | A weekly team meeting; the User has a question and an idea to add.

# online-meetings

@online-meetings-sound | Không nghe rõ | Báo bạn không nghe thấy và nhờ nói to hơn.
Sorry, I can't hear you. = Xin lỗi, tôi không nghe thấy anh chị. | V l20
Excuse me, can you speak a little louder? = Xin lỗi, anh chị nói to hơn một chút được không? | V sorry
Sorry, I didn't hear that. Can you say it again? = Xin lỗi, tôi chưa nghe được. Anh chị nói lại được không? | V sorry
Could you be more specific? = Anh chị nói cụ thể hơn được không? | V clarify
* Báo bạn không nghe thấy
* Nhờ người kia nói lại

@online-meetings-run | Vào và rời cuộc gọi | Xin chờ, nghỉ giữa giờ, cảm ơn và chào.
Just give me one minute. = Cho tôi một phút thôi. | V l32
Let's take a break. = Mình nghỉ một lát nhé. | V ubreak
Thank you for having me. = Cảm ơn anh chị đã mời tôi. | V hotel
See you next week! = Hẹn gặp anh chị tuần sau! | V u22
* Xin chờ một phút trước khi bắt đầu
* Cảm ơn và chào khi rời cuộc gọi

? a client in another country on a video call | The sound is bad and the client sometimes speaks too quietly.

# giving-instructions

@giving-instructions-assign | Giao một việc | Giao việc, dặn điều quan trọng và hỏi người kia hiểu chưa.
I have a new assignment for you! = Tôi có việc mới cho bạn đây! | V l19
When you arrive, please come to my office. = Khi nào tới, bạn ghé phòng tôi nhé. | V l19
Make sure that you put it on the official form. = Nhớ ghi vào mẫu chính thức nhé. | V u28
Do you understand what I want? = Bạn hiểu ý tôi chưa? | V l41
* Giao một việc cho người mới
* Hỏi xem họ đã hiểu chưa

@giving-instructions-explain | Giải thích và động viên | Nói kế hoạch, làm rõ ý và giúp người kia yên tâm.
Here's the plan. = Kế hoạch là thế này. | V l41
Let me clarify that. = Để tôi nói rõ hơn. | V clarify
You don't need to be nervous. = Bạn không cần lo đâu. | V l28
Let's get to work! = Mình bắt tay vào việc thôi! | V l41
* Nói kế hoạch làm một việc
* Giải thích lại khi người kia chưa hiểu

? a new team member on their first task | The User explains the task; the new member asks what is not clear.

# deadlines

@deadlines-when | Hạn chót là khi nào | Nói hạn của một việc và còn bao nhiêu thời gian.
My deadline is tomorrow! = Hạn chót của tôi là ngày mai! | V l10
The report is due today. = Hôm nay là hạn nộp báo cáo. | V separable
You have until Friday to finish the report. = Bạn có tới thứ Sáu để làm xong báo cáo. | V until
We still have time! = Mình vẫn còn thời gian! | V l10
* Nói hạn chót của một việc
* Giao hạn cho người khác

@deadlines-priorities | Việc nào trước | Nói bạn đang có việc gấp và hỏi cần bao lâu.
I have a few important things to do today. = Hôm nay tôi có vài việc quan trọng phải làm. | V offverbs
I have to give a big presentation in one hour. = Một tiếng nữa tôi có buổi thuyết trình lớn. | V l43
I don't have time right now. = Giờ tôi không có thời gian. | V l22
Please let me know how much time you will need for that project. = Cho tôi biết bạn cần bao nhiêu thời gian cho dự án đó nhé. | V headsup
* Kể hai việc quan trọng hôm nay
* Hỏi đồng nghiệp cần bao nhiêu thời gian

? a coworker who asks for help with one more task | The User has a deadline tomorrow and must say what comes first.

# hosting-visitors

@hosting-visitors-welcome | Đón khách tới công ty | Giúp khách mang đồ, mời nước và chào tạm biệt.
Let me help you with your bags. = Để tôi xách túi giúp anh chị. | V l38
Do you prefer coffee or tea? = Anh chị thích cà phê hay trà? | V prefer
Would you like sugar and cream in your coffee? = Anh chị dùng cà phê với đường và kem không? | V would
It's been a pleasure meeting you. = Rất vui được gặp anh chị. | V u29
* Đón khách và mời nước
* Chào tạm biệt khi khách về

@hosting-visitors-trip | Khi đi công tác | Đặt phòng, hỏi giá gồm những gì và báo phòng có vấn đề.
I'd like to make a reservation for today until Thursday. = Tôi muốn đặt phòng từ hôm nay tới thứ Năm. | V hotel
What's included in the price? = Giá này gồm những gì? | V hotel
Which restaurant do you recommend? = Anh chị gợi ý nhà hàng nào? | V recommend
I'm sorry to bother you, but my hotel room is a little cold. = Xin lỗi đã làm phiền, nhưng phòng của tôi hơi lạnh. | V complain
* Đặt phòng khách sạn cho chuyến công tác
* Báo một vấn đề của phòng

? a hotel receptionist | The User has just arrived for a three-day business trip.

# handling-complaints

@handling-complaints-needs | Hỏi khách cần gì | Chào khách, hỏi rõ nhu cầu và hỏi thêm.
How can I assist you today? = Hôm nay tôi giúp gì được cho anh chị? | V hotel
May I ask the name of the product you want to order? = Cho tôi hỏi tên sản phẩm anh chị muốn đặt? | V tips
Are you looking for the button to order? = Anh chị đang tìm nút đặt hàng phải không? | V tips
Is there anything else I can help you with today? = Hôm nay anh chị còn cần tôi giúp gì nữa không? | A hotel | Is there anything else I can help you today, ma’am?
* Chào khách và hỏi họ cần gì
* Hỏi một câu để làm rõ

@handling-complaints-steps | Xử lý phàn nàn theo bốn bước | Đi đủ bốn bước: xin lỗi, xác nhận, nói cách xử lý, cảm ơn.
There has been an error on our part and we apologize. = Lỗi là ở phía chúng tôi, chúng tôi xin lỗi. | V apology
I want to make sure I understand. = Tôi muốn chắc là mình hiểu đúng. | V interrupt
Let me get the manager. = Để tôi gọi quản lý. | V complain
Thanks for calling me. = Cảm ơn anh chị đã gọi cho tôi. | V thanking
* Xin lỗi và nhắc lại vấn đề của khách
* Nói bạn sẽ làm gì tiếp theo

? an unhappy customer on the phone | Their order arrived two days late and one item is missing.

# presenting

@presenting-open | Mở đầu và dẫn ý | Nói chủ đề, phần đầu tiên và đưa ví dụ.
Today, we will talk about our sales. = Hôm nay chúng ta sẽ nói về doanh số. | A indirect | In today’s program, we will talk about indirect questions.
Let's start with planning. = Ta bắt đầu với phần lập kế hoạch. | V present3
Let me give you an example. = Để tôi đưa một ví dụ. | V ebe
Let's look at two examples. = Ta cùng xem hai ví dụ. | V ebe
* Mở đầu một bài nói về công việc của bạn
* Nói bạn bắt đầu từ phần nào

@presenting-numbers | Nói về số liệu | Chỉ vào biểu đồ, nói xu hướng và kết bài.
If you look at this chart, you will see something good. = Nhìn vào biểu đồ này, mọi người sẽ thấy một điều đáng mừng. | V l41
As you can see, income is expected to grow. = Như mọi người thấy, thu nhập dự kiến sẽ tăng. | V ebe
Our surveys show that customers want faster delivery. = Khảo sát của chúng tôi cho thấy khách muốn giao hàng nhanh hơn. | A ebe | Our surveys show that
Thank you for your time. = Cảm ơn mọi người đã dành thời gian. | V ebe
* Mô tả một biểu đồ tăng hoặc giảm
* Kết bài và cảm ơn

? a director who listens to the User's short talk and asks two questions | A five-minute talk about last month's results.

# reviews

@reviews-praise | Khen người cùng nhóm | Khen một việc cụ thể và đáp lại lời khen.
You did really well this week. = Tuần này bạn làm rất tốt. | V u22
You are such a hard worker. = Bạn chăm chỉ thật đấy. | V compliment
You're great at bringing people together. = Bạn rất giỏi gắn kết mọi người. | V compliment
That's very kind of you. = Bạn tử tế quá. | V compliment
* Khen một việc đồng nghiệp vừa làm
* Đáp lại khi được khen

@reviews-advice | Buổi nói chuyện 1-1 | Xin góp ý, nói điều cần cải thiện và cảm ơn.
I'd like to get your advice on my latest project. = Tôi muốn xin lời khuyên của anh chị về dự án mới nhất của tôi. | V u8
What skills would you like to improve? = Bạn muốn cải thiện kỹ năng nào? | V ureview
I'd say that you need more practice. = Tôi nghĩ bạn cần tập thêm. | V would
Thanks for the advice. = Cảm ơn lời khuyên của anh chị. | V l51
* Xin góp ý về một việc bạn đang làm
* Góp ý nhẹ nhàng cho người khác

? a manager in a yearly one-to-one review | They praise one thing and ask the User to improve another.

# disagreeing

@disagreeing-politely | Không đồng ý lịch sự | Nói bạn hiểu ý người kia trước khi nói bạn nghĩ khác.
I'm afraid I disagree. = Tôi e là mình không đồng ý. | V opinions
I see your point, but I do not agree. = Tôi hiểu ý anh chị, nhưng tôi không đồng ý. | V differ
I understand what you are saying, but I disagree. = Tôi hiểu điều anh chị nói, nhưng tôi nghĩ khác. | V differ
We can agree on that. = Điểm đó thì chúng ta đồng ý với nhau. | V u4
* Không đồng ý với một ý kiến và nói lý do
* Tìm một điểm cả hai cùng đồng ý

@disagreeing-decline | Từ chối khéo | Từ chối một lời mời hoặc lời nhờ mà không làm mất lòng.
Thanks, I'm fine. = Cảm ơn, tôi không cần đâu. | V sayno
I wish I could, but I have other plans. = Tôi cũng muốn lắm, nhưng tôi có hẹn rồi. | V sayno
Sorry but I won't make it to dinner. = Xin lỗi, tôi không tới ăn tối được. | V sorry
No thanks, but I would like some water. = Không, cảm ơn, nhưng cho tôi xin chút nước. | V sayno
* Từ chối một lời mời ăn tối
* Từ chối một việc và đề nghị cách khác

? a coworker with strong opinions | They want to change the plan of a project; the User thinks it is a bad idea.

# negotiating

@negotiating-price | Trả giá | Hỏi giá, đề nghị giá khác và chốt.
How much is this? = Cái này bao nhiêu tiền? | V price
Would you take 15? = 15 thì anh chị bán không? | V price
I would take 17 for it. = 17 thì tôi bán. | V price
Ok, that works. = Được, vậy ổn rồi. | V price
* Hỏi giá và đề nghị một giá thấp hơn
* Chốt một giá cả hai cùng chịu

@negotiating-value | Nói vì sao đáng giá | Nêu điểm mạnh của dịch vụ và mời khách liên hệ.
Our service is very easy to use. = Dịch vụ của chúng tôi rất dễ dùng. | V ebe
We deliver important packages seven days a week, even in heavy traffic. = Chúng tôi giao hàng quan trọng bảy ngày một tuần, kể cả khi kẹt xe. | V ebe
Here's my business card. = Đây là danh thiếp của tôi. | V ebe
Please feel free to contact me if you would like to know more. = Nếu muốn biết thêm, anh chị cứ liên hệ với tôi. | V ebe
* Nói hai điểm mạnh của dịch vụ bạn bán
* Mời khách liên hệ lại

? a buyer who thinks the price is too high | The User sells a delivery service and wants to keep the customer.

# job-interview

@job-interview-about-me | Nói về bản thân | Nói điểm mạnh, kinh nghiệm và một điều đã rút ra.
Thanks for the opportunity. = Cảm ơn anh chị đã cho tôi cơ hội này. | V l22
I'm good at asking questions. = Tôi giỏi đặt câu hỏi. | A l22 | you're good at asking questions
I've been working for several years now. = Tôi đi làm được vài năm rồi. | V l50
I've learned from that and I don't do it anymore. = Tôi đã rút kinh nghiệm và không làm vậy nữa. | V int2002
* Giới thiệu kinh nghiệm trong ba câu
* Kể một lỗi cũ và điều bạn rút ra

@job-interview-ask | Hỏi lại nhà tuyển dụng | Hỏi về công việc, và xin chút thời gian để nghĩ.
What are some of the objectives you would like accomplished in this job? = Anh chị muốn người làm vị trí này đạt những mục tiêu nào? | V int2002
What would you like to have done within the next two or three months? = Trong hai ba tháng tới anh chị muốn hoàn thành việc gì? | V int2002
What will I be doing? = Tôi sẽ làm những việc gì? | V l19
May I think about that for a moment? = Cho tôi nghĩ một chút được không? | V int2002
* Hỏi một câu về mục tiêu công việc
* Xin thêm thời gian trước một câu khó

? a friendly but direct hiring manager | A short interview for a job the User wants.

# leading-meetings

@leading-meetings-open | Mở đầu cuộc họp | Gọi mọi người vào, cảm ơn và bắt đầu.
Excuse me, everyone, the meeting is starting in five minutes. = Mọi người ơi, năm phút nữa cuộc họp bắt đầu. | V sorry
Thanks for coming! = Cảm ơn mọi người đã tới! | V l32
Let's get started. = Ta bắt đầu nhé. | V ebe
What is our first question? = Câu hỏi đầu tiên của chúng ta là gì? | V l32
* Mời mọi người vào họp
* Mở đầu và nói câu hỏi cần bàn

@leading-meetings-close | Dẫn dắt và kết thúc | Kéo mọi người về việc chính, hỏi còn thắc mắc gì và chốt.
So, anyway, do you think the budget details are correct or not? = Thôi, quay lại việc chính, mọi người thấy các chi tiết ngân sách đúng chưa? | V anyway
Can you give me an example? = Bạn cho tôi một ví dụ được không? | V clarify
Do you have any questions? = Mọi người có câu hỏi nào không? | V sayno
We will meet next Friday. = Thứ Sáu tuần sau chúng ta sẽ gặp nhau. | V u17
* Đưa cuộc họp về lại việc chính
* Kết thúc và hẹn buổi sau

? a talkative team member | The User leads the meeting; the talk keeps moving away from the budget.
`;
