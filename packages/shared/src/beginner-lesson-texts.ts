/**
 * The lessons only the path for beginners has, written like those of
 * `office-lesson-texts.ts`. No English teacher has reviewed them yet.
 */
export const BEGINNER_LESSON_TEXTS = `
# spelling-numbers

@spell-name | Đánh vần tên | Hỏi tên và đánh vần tên từng chữ một.
What is your name? = Bạn tên là gì? | V l16
My name is Sabrina. = Mình tên là Sabrina. | V l16
Is that A-N-A? = Có phải là A-N-A không? | V l1
Let's try that again. = Mình thử lại lần nữa nhé. | V l1
* Nói tên của bạn
* Đánh vần tên của bạn bằng tiếng Anh

@say-number | Đọc số điện thoại | Hỏi đúng người, đọc số và báo nhầm số.
Is this Marsha? = Có phải Marsha đang nghe máy không? | V l3
Is this 555-8986? = Đây có phải số 555-8986 không? | V l3
You have the wrong number. = Bạn gọi nhầm số rồi. | V l3
One more time. = Một lần nữa nhé. | V l3
* Đọc một số điện thoại, từng số một
* Báo cho người gọi biết họ nhầm số

? a hotel receptionist who writes down names and phone numbers | The User is checking in and has to spell their name and say their number.

# things

@things-name | Gọi tên đồ vật | Hỏi mượn và nói một vật là gì.
Do you have a pen? = Bạn có bút không? | V l4
I have a pen in my bag. = Mình có một cây bút trong túi. | V l4
It is not a pen. = Đó không phải là bút. | V l4
It is a book. = Đó là một quyển sách. | V l4
* Nói ba món đồ đang ở gần bạn
* Nói một món đồ không phải là gì

@things-whose | Đồ này của ai? | Hỏi và nói một món đồ là của ai.
Is this bag yours? = Cái túi này của bạn à? | V l37
It's not mine. = Không phải của mình. | V l37
It might be his. = Có thể là của anh ấy. | V l37
Yes, that's mine. = Đúng rồi, của mình đấy. | V l37
* Hỏi một món đồ là của ai
* Nhận lại đồ của mình

? the person at a lost-and-found desk | The User has lost a bag and must say what is in it and which one is theirs.

# family

@family-photo | Xem ảnh gia đình | Chỉ vào ảnh và giới thiệu từng người.
This is my mother and this is my father. = Đây là mẹ mình, còn đây là bố mình. | V l12
Who is that woman in the picture? = Người phụ nữ trong ảnh là ai vậy? | V l12
This is my Uncle John. = Đây là chú John của mình. | V l12
He is my father's brother. = Chú ấy là em trai của bố mình. | V l12
* Giới thiệu hai người trong gia đình bạn
* Hỏi về một người trong ảnh

@family-miss | Nhớ nhà | Kể về họ hàng và nói mình đang nhớ nhà.
They are my cousins. = Họ là anh chị em họ của mình. | V l12
What do they do? = Họ làm nghề gì? | V l12
I'm thinking about my family. = Mình đang nghĩ về gia đình. | V l12
I'm feeling homesick. = Mình đang nhớ nhà. | V l12
* Kể người thân của bạn làm nghề gì
* Nói cảm giác khi ở xa nhà

? a new friend who loves looking at photos | The User is showing photos of their family on their phone.

# daily-routine

@routine-morning | Buổi sáng | Kể việc bạn làm mỗi sáng.
I wake up at 6am every day. = Ngày nào mình cũng dậy lúc 6 giờ sáng. | V badhabits
After I wake up, I always make my bed. = Dậy xong mình luôn dọn giường. | V mornings
I'm having breakfast right now. = Mình đang ăn sáng. | V haveeat
I always feel great after I jog. = Chạy bộ xong mình luôn thấy khỏe khoắn. | V l17
* Nói bạn dậy lúc mấy giờ
* Kể hai việc bạn làm mỗi sáng

@routine-week | Trong tuần | Nói những việc lặp lại mỗi tuần.
What do you and your family do together? = Bạn và gia đình thường làm gì cùng nhau? | V l17
We always eat dinner together. = Nhà mình luôn ăn tối cùng nhau. | A l17 | We always eat dinner together and sometimes we play board games.
Friday nights are when I visit my parents. = Tối thứ Sáu là lúc mình về thăm bố mẹ. | V l17
I'll do my errands on Sunday. = Chủ nhật mình sẽ làm mấy việc lặt vặt. | V l17
* Kể một việc bạn làm mỗi tuần
* Hỏi thói quen của người kia

? a curious new roommate | They want to know about the User's mornings and week, to share the home well.

# home

@home-where | Bạn sống ở đâu? | Nói bạn ở nhà hay căn hộ, ở với ai.
Tell me about where you live. = Kể mình nghe về chỗ bạn ở đi. | V live
I live in an apartment. = Mình sống ở căn hộ. | V live
The apartment has three rooms. = Căn hộ có ba phòng. | V live
I share a room with my sister. = Mình ở chung phòng với chị gái. | V live
* Nói bạn sống ở nhà hay căn hộ
* Nói chỗ ở của bạn có mấy phòng

@home-rooms | Các phòng trong nhà | Nói mình làm gì ở phòng nào.
Where are you? = Bạn đang ở đâu? | V l5
It is a beautiful kitchen! = Căn bếp đẹp quá! | V l5
We cook in the kitchen. = Nhà mình nấu ăn trong bếp. | V l5
We relax in the living room. = Nhà mình nghỉ ngơi ở phòng khách. | V l5
* Dẫn khách đi xem nhà bạn
* Khen một căn phòng

? a friend visiting the User's home for the first time | They want to see every room and ask what the User does there.

# hobbies

@hobbies-like | Bạn thích làm gì? | Hỏi và nói điều mình thích.
What do you like to do in Washington D.C.? = Bạn thích làm gì ở Washington D.C.? | V l16
I like the museums. = Mình thích các bảo tàng. | V l16
I like that too! = Mình cũng thích điều đó! | V l16
I love running. = Mình mê chạy bộ. | V l51
* Nói hai việc bạn thích làm
* Hỏi người kia thích làm gì ở thành phố của bạn

@hobbies-more | Thích nhiều, thích ít | Nói mình mê điều gì và không mê điều gì.
I'm really into karaoke. = Mình mê hát karaoke lắm. | V crazy
I'm a big fan of sushi. = Mình rất thích ăn sushi. | V crazy
He's not really into baseball. = Anh ấy không mê bóng chày lắm. | V crazy
But he loves soccer. = Nhưng anh ấy mê bóng đá. | V crazy
* Nói một điều bạn rất mê
* Nói một điều người thân của bạn không thích

? a cheerful person at the next table in a café | They want to find a hobby that they and the User share.

# weather

@weather-ask | Hỏi thời tiết | Hỏi trời hôm nay thế nào và trả lời.
Is it windy today? = Hôm nay trời có gió không? | V l9
No, it is not windy today. = Không, hôm nay trời không có gió. | V l9
Is it sunny today? = Hôm nay trời có nắng không? | V l9
It is sunny. = Trời nắng. | V l9
* Hỏi thời tiết hôm nay
* Nói thời tiết chỗ bạn đang ở

@weather-cold | Nóng và lạnh | Than nóng, than lạnh và nói mình thích trời nào.
It's really hot today. = Hôm nay trời nóng thật. | V l19
That is cold! = Lạnh thế! | V l9
Is it snowy today? = Hôm nay trời có tuyết không? | V l9
They hate cold weather and snow. = Họ ghét trời lạnh và tuyết. | V crazy
* Than về một ngày rất nóng
* Nói ai đó ghét kiểu thời tiết nào

? a friend who lives in a very cold country | They are on a video call with the User, and both compare the weather.

# abilities

@abilities-ask | Bạn biết làm gì? | Hỏi và trả lời về việc biết làm hay không.
Can you drive? = Bạn biết lái xe không? | V l20
Can you cook? = Bạn biết nấu ăn không? | V l20
Can you write code? = Bạn biết viết code không? | V l20
No, I cannot teach. = Không, mình không biết dạy học. | V l20
* Nói hai việc bạn biết làm
* Nói một việc bạn chưa biết làm

@abilities-cheer | Ai cũng có điểm mạnh | Động viên người đang thiếu tự tin.
I don't have a skill. = Mình chẳng giỏi gì cả. | V l20
Everyone has a skill. = Ai cũng giỏi một điều gì đó. | V l20
Writing is easy. = Viết thì dễ thôi. | V l20
You can be a writer! = Bạn có thể làm nhà văn đấy! | V l20
* Nói một việc bạn thấy dễ
* Động viên một người bạn

? the organizer of a small charity event | They need helpers and want to find out what the User can and cannot do.

# directions

@directions-where | Nó ở đâu? | Hỏi và chỉ một nơi nằm cạnh nơi nào.
Where is the gym? = Phòng tập ở đâu? | V l6
The gym is across from the lounge. = Phòng tập ở đối diện phòng chờ. | V l6
It's next to the mailroom. = Nó ở cạnh phòng thư. | V l6
Go that way. = Đi lối kia. | V l6
* Hỏi một nơi ở đâu
* Chỉ đường bằng "next to" hoặc "across from"

@directions-route | Đi thế nào? | Hỏi chỗ gần đây và chỉ rẽ trái, rẽ phải.
Is there a bank near here? = Gần đây có ngân hàng nào không? | V l11
There is a bank behind you. = Có một ngân hàng ngay sau lưng bạn. | V l11
Turn right, turn left, then go straight ahead. = Rẽ phải, rẽ trái, rồi đi thẳng. | A myplace | Exit Metro, turn right, turn left, then go straight ahead?
My apartment is near a coffee shop. = Căn hộ của mình ở gần một quán cà phê. | V myplace
* Hỏi đường đến ngân hàng gần nhất
* Chỉ đường từ quán cà phê về nhà bạn

? a stranger on the street who knows the area well | The User is lost and looking for a bank.

# shopping

@shopping-clothes | Thử quần áo | Hỏi thử đồ và nói có vừa không.
How about jeans and a t-shirt? = Quần jean với áo thun thì sao? | V l14
Yes, it is too small. = Ừ, nó chật quá. | V l14
Let's try a green shirt and a skirt. = Mình thử áo sơ mi xanh với chân váy đi. | V l14
That looks great. = Trông đẹp đấy. | V l14
* Nói một món đồ quá chật
* Khen một bộ đồ

@shopping-pay | Mua và trả tiền | Nói mình muốn mua gì và trả bằng cách nào.
First, I want to buy some shrimp. = Trước hết mình muốn mua ít tôm. | V l30
Is that everything you need? = Bạn cần vậy thôi phải không? | V l30
Cash or credit? = Bạn trả tiền mặt hay thẻ? | V l30
Credit, please. = Cho mình trả bằng thẻ. | V l30
* Nói hai món bạn muốn mua
* Trả tiền bằng thẻ

? a friendly shop assistant | The User needs a shirt in the right size, then pays for it.

# eating-out

@eating-counter | Gọi món ở quầy | Gọi đồ uống, nói ăn tại chỗ hay mang đi.
Can I get a medium tea, please? = Cho mình một ly trà cỡ vừa nhé? | V restaurant
Do you want anything else with that? = Bạn có dùng thêm gì không? | V restaurant
Is that for here or to go? = Bạn dùng ở đây hay mang đi? | V restaurant
For here, thanks. = Ở đây, cảm ơn bạn. | V restaurant
* Gọi một ly đồ uống bạn thích
* Nói bạn dùng ở đây hay mang đi

@eating-restaurant | Ở nhà hàng | Nhờ gợi ý, xin thêm thời gian và tính tiền.
Are you ready to order? = Anh chị gọi món chưa ạ? | V restaurant
We just need a few more minutes, please. = Cho chúng tôi thêm vài phút nhé. | V restaurant
What would you recommend? = Bạn gợi ý món nào? | V restaurant
Can we have the check, please? = Cho chúng tôi tính tiền nhé? | V restaurant
* Nhờ phục vụ gợi ý một món
* Xin tính tiền

? a server in a small family restaurant | The User has just sat down and is hungry.

# getting-around

@travel-compare | Đi bằng gì? | Nói mình đi đâu và đi gì cho nhanh.
Where are you going? = Bạn đi đâu đấy? | V l31
Don't take the bus. = Đừng đi xe buýt. | V l31
A taxi is faster than a bus. = Taxi nhanh hơn xe buýt. | V l31
That is why I'm taking a taxi. = Vì thế mình mới đi taxi. | V l31
* Nói bạn đi làm bằng gì
* So sánh hai cách đi

@travel-ticket | Vé và giờ giấc | Hỏi giờ, hỏi vé và khuyên mua vé trước.
What time is the game? = Mấy giờ trận đấu bắt đầu? | V l31
Do you have a ticket? = Bạn có vé chưa? | V l31
No, not yet. = Chưa, mình chưa có. | V l31
Next time, you should buy your ticket online. = Lần sau bạn nên mua vé trên mạng. | V l31
* Hỏi mấy giờ bắt đầu
* Nói bạn đã có vé hay chưa

? a friend going to a football match with the User | They are late and must choose how to get there.

# health

@health-unwell | Nói mình không khỏe | Nói mình ốm và khuyên người ốm.
What is wrong? = Bạn bị sao vậy? | V l27
I do not feel well. = Mình thấy không khỏe. | V l27
I think I'm sick. = Chắc mình ốm rồi. | V l27
You should call your doctor. = Bạn nên gọi cho bác sĩ. | V l27
* Nói hôm nay bạn thấy thế nào
* Khuyên một người đang ốm

@health-doctor | Nói chuyện với bác sĩ | Trả lời bác sĩ về triệu chứng.
Do you have a sore throat? = Bạn có đau họng không? | V l27
I have a cough. = Tôi bị ho. | V l27
When did you start feeling sick? = Bạn bắt đầu thấy mệt từ khi nào? | V l27
I slept a lot and I drank a lot of water. = Tôi đã ngủ nhiều và uống nhiều nước. | V l27
* Nói hai triệu chứng
* Nói bạn thấy mệt từ khi nào

? a kind doctor on the phone | The User has a cold and calls for advice. Keep it a language exercise, and give no real medical advice.

# invitations

@invite-ask | Rủ và từ chối | Rủ bạn đi cùng, nhận lời hoặc từ chối.
Can you come with me? = Bạn đi với mình được không? | V l21
Will you be busy all day? = Bạn bận cả ngày à? | V l21
That sounds like fun. = Nghe vui đấy. | V l21
Sorry, I can't come with you. = Xin lỗi, mình không đi cùng bạn được. | V l21
* Rủ một người bạn đi chơi
* Từ chối một lời rủ

@invite-time | Chọn ngày gặp | Tìm một buổi cả hai cùng rảnh.
Are you busy on Friday night? = Tối thứ Sáu bạn có bận không? | V l17
I'm not busy Monday night. = Tối thứ Hai mình không bận. | V l17
How about on Wednesday night? = Tối thứ Tư thì sao? | V l17
See you soon! = Hẹn sớm gặp lại! | V myplace
* Hỏi bạn mình rảnh hôm nào
* Chốt một buổi hẹn

? a busy friend | The User wants to see a movie with them this week, but some evenings do not work.

# past-stories

@past-day | Một ngày đáng nhớ | Kể hôm qua mình ở đâu và thấy gì.
Yesterday was the most amazing day. = Hôm qua là ngày tuyệt nhất. | V l24
I was at work. = Lúc đó mình đang ở chỗ làm. | V l24
Then, I saw something! = Rồi mình thấy một thứ! | V l24
The whole day was a lot of fun! = Cả ngày hôm đó rất vui! | V l24
* Nói hôm qua bạn ở đâu
* Kể một điều bạn đã thấy

@past-event | Chuyện gì đã xảy ra? | Hỏi và kể một chuyện đã qua.
What happened? = Chuyện gì đã xảy ra vậy? | V l28
But it was not easy. = Nhưng chuyện đó không dễ. | V l28
I was afraid. = Lúc đó mình sợ. | V l28
I passed my driving test! = Mình đã thi đậu bằng lái! | V l28
* Hỏi bạn mình chuyện gì đã xảy ra
* Kể một lần bạn làm được việc khó

? a close friend who loves stories | They have not seen the User for a week and want to hear about one day of it.

# future-plans

@plans-holiday | Kỳ nghỉ tới | Hỏi và nói về kế hoạch đi chơi.
Are you going on vacation this summer? = Hè này bạn có đi nghỉ không? | V summer
This summer I am too busy. = Hè này mình bận quá. | V summer
I can go on vacation next summer. = Hè sang năm mình đi nghỉ được. | V summer
That will be fun! = Sẽ vui lắm đấy! | V summer
* Nói khi nào bạn được nghỉ
* Hỏi kế hoạch của người kia

@plans-might | Chưa chắc lắm | Nói một việc có thể xảy ra hoặc không.
Are you going? = Bạn có đi không? | V l34
I might go. = Có thể mình sẽ đi. | V l34
I might not go. = Có thể mình không đi. | V l34
This is going to be fun! = Sắp vui rồi đây! | V l34
* Nói một việc bạn chưa chắc
* Hỏi ai đó có đi không

? a friend dreaming about a trip | They want the User to come along next summer.

# advice

@advice-should | Bạn nên… | Khuyên nhẹ nhàng và nhận lời khuyên.
You should be more careful. = Bạn nên cẩn thận hơn. | V l25
I know I should be more careful. = Mình biết là mình nên cẩn thận hơn. | V l25
Don't go to work for a couple of days. = Đừng đi làm trong vài ngày nhé. | V l27
Good point. = Có lý. | V l31
* Khuyên một người đang mệt
* Đáp lại một lời khuyên

@advice-suggest | Hay là mình… | Gợi ý một việc và hỏi thêm gợi ý.
Let's get coffee! = Mình đi uống cà phê đi! | V l4
Okay, let's try it! = Được, mình thử xem! | V summer
Great idea! = Ý hay đấy! | V summer
Do you have any other suggestions? = Bạn còn gợi ý nào khác không? | V l48
* Gợi ý một việc cho cuối tuần
* Hỏi thêm một gợi ý khác

? a friend who works too much and sleeps badly | They ask the User what to change in their week.

# experiences

@experience-ever | Bạn đã từng…? | Hỏi và nói điều đã từng hoặc chưa từng làm.
Have we met before? = Mình gặp nhau bao giờ chưa nhỉ? | V l48
I don't think so. = Mình nghĩ là chưa. | V l48
Have you ever seen the Grand Canyon? = Bạn đã bao giờ thấy Grand Canyon chưa? | V pastperfect
I have never been to France. = Mình chưa từng đến Pháp. | V pastperfect
* Hỏi người kia đã từng đến đâu
* Nói một nơi bạn chưa từng đến

@experience-done | Đã làm rồi | Nói việc đã làm và làm mấy lần.
I have seen the movie three times. = Mình đã xem phim đó ba lần rồi. | V pastperfect
I've visited that museum many times. = Mình đã đến bảo tàng đó nhiều lần. | V l48
I have already eaten. = Mình ăn rồi. | V pastperfect
I've never been to any zoos! = Mình chưa từng đến sở thú nào cả! | V l48
* Kể một việc bạn đã làm nhiều lần
* Nói bạn đã ăn hay chưa

? a traveller waiting for the same flight | They love travelling and ask what the User has seen and done.
`;
