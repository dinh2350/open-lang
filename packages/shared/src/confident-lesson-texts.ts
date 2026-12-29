/**
 * The lessons only the path to talk with confidence has, written like those
 * of `office-lesson-texts.ts`. No English teacher has reviewed them yet.
 */
export const CONFIDENT_LESSON_TEXTS = `
# keep-talking

@keep-ask | Hỏi thêm một câu | Hỏi tiếp để câu chuyện không dừng lại.
What do you do for a living? = Bạn làm nghề gì? | V job
How long have you been doing it? = Bạn làm việc đó bao lâu rồi? | V job
For about five years now. = Cũng khoảng năm năm rồi. | V job
Do you enjoy your work? = Bạn có thích công việc của mình không? | V job
* Hỏi hai câu nối tiếp nhau về một người
* Trả lời, rồi hỏi lại một câu

@keep-open | Trả lời mở ra chuyện mới | Trả lời dài hơn một chữ để người kia nói tiếp.
I really feel like we've met before. = Mình cứ có cảm giác mình gặp nhau rồi. | V l48
Where did you go in Canada? = Bạn đã đi những đâu ở Canada? | V continue
No, but I plan to see it soon. = Chưa, nhưng mình định sớm đi xem. | V continue
Tell me more. = Kể thêm cho mình nghe đi. | V b5
* Trả lời "chưa" rồi nói thêm một ý
* Hỏi về một chuyến đi của người kia

? a friendly stranger sitting next to the User at a wedding | Neither knows anyone else at the table. They give short answers until the User asks a good question.

# compliments

@compliment-give | Khen thật lòng | Khen nhà cửa, đồ đạc và cách làm việc của người khác.
What a beautiful home you have! = Nhà bạn đẹp quá! | V compliment
How long have you lived here? = Bạn sống ở đây bao lâu rồi? | V compliment
Where did you get it? = Bạn mua cái đó ở đâu vậy? | V compliment
Sam, you're great at bringing people together. = Sam này, bạn gắn kết mọi người giỏi thật. | V compliment
* Khen một món đồ rồi hỏi thêm về nó
* Khen một điều người kia làm giỏi

@compliment-reply | Đáp lời khen, lời cảm ơn | Nhận lời khen tự nhiên và cảm ơn cho ấm áp.
That's a nice thing to say. = Bạn nói vậy mình vui lắm. | V compliment
I really appreciate that. = Mình thật sự cảm kích điều đó. | V appreciate
You shouldn't have gotten me such a nice gift! = Bạn tặng mình món quà đẹp thế này làm gì, ngại quá! | V appreciate
Don't mention it. = Có gì đâu. | V welcome
* Đáp một lời khen về bạn
* Cảm ơn vì một món quà bất ngờ

? a friend who has just moved into a new home and is giving a small party | They show the User around, then open the gift the User has brought.

# feelings

@feelings-good | Khi vui | Nói mình háo hức và vui tới mức nào.
I'm just so excited. = Mình háo hức quá đi mất. | V u23
I can't wait to meet her. = Mình mong gặp cô ấy quá. | V u26
I can't tell you how much fun this is. = Vui không tả nổi luôn. | V b20
I've never felt better! = Chưa bao giờ mình thấy khỏe thế này! | V b24
* Nói một điều bạn đang mong chờ
* Kể một lúc bạn thấy rất vui

@feelings-low | Khi không vui | Nói điều làm mình bực, và cảm ơn người chịu nghe.
Your jokes are really getting to me. = Mấy câu đùa của bạn làm mình bực thật đấy. | V cheerup
I don't want you to be lonely. = Mình không muốn bạn phải cô đơn. | V b9
Wow, I feel better. = Ôi, mình thấy nhẹ lòng hơn rồi. | V l45
You are a great listener. = Bạn biết lắng nghe thật. | V l45
* Nói một điều gần đây làm bạn bực
* Cảm ơn người đã nghe bạn nói

? an old friend who can hear that something is wrong | They call in the evening, ask how the User has been, and want to hear both a good thing and a bad thing from this week.

# movies-music

@movie-talk | Nói về một bộ phim | Hỏi và kể phim nói về điều gì, để lại gì trong bạn.
Do you like scary movies? = Bạn có thích phim kinh dị không? | V scary
What is the movie about? = Phim nói về gì vậy? | V movie
The movie was about inequality. = Phim nói về sự bất bình đẳng. | V movie
The movie made me think about our world. = Bộ phim khiến mình nghĩ về thế giới này. | V movie
* Nói một phim bạn thích nói về điều gì
* Nói phim đó khiến bạn nghĩ tới điều gì

@music-talk | Nói về một bài hát | Tả bài hát và giọng ca bằng vài chữ.
The music sounds nice. = Nhạc nghe hay đấy. | V music
This music is relaxing. = Nhạc này nghe thư giãn. | V music
This song is very touching. = Bài này cảm động lắm. | V music
Her voice is out of this world! = Giọng cô ấy hay tuyệt trần! | V music
* Tả một bài hát bạn hay nghe
* Khen giọng của một ca sĩ

? a friend choosing what to do on Saturday night | They cannot decide between a movie and a concert, and want to hear what the User has seen or heard lately.

# opinions

@opinion-give | Nói ý kiến của mình | Nêu ý kiến và hỏi ý người khác.
In my opinion, Bangkok has the best street food. = Theo mình, Bangkok có đồ ăn đường phố ngon nhất. | V opinions
There's no question about it. = Chuyện đó thì khỏi bàn. | V opinions
What are your thoughts on tonight's activities? = Bạn nghĩ sao về các hoạt động tối nay? | V opinions
It's often a matter of personal choice. = Cái đó thường tùy sở thích mỗi người. | V opinions
* Nói thành phố nào có đồ ăn ngon nhất theo bạn
* Hỏi ý kiến người kia về một việc

@opinion-discuss | Bàn qua bàn lại | Bảo vệ ý mình mà vẫn ghi nhận ý người kia.
This is what I think. = Mình nghĩ thế này. | V u3
There is no way that Texas has the best barbecue. = Làm gì có chuyện Texas có món thịt nướng ngon nhất. | V u8
That is a very interesting point of view, Pete. = Cách nhìn đó thú vị đấy, Pete. | V u4
I hear what you're saying, Anna. = Mình hiểu ý bạn, Anna. | V u4
* Nói một ý kiến rồi đưa một lý do
* Ghi nhận ý người kia trước khi nói ý mình

? a friend who loves to argue about food | They say the best food in Vietnam is in their home town, and want the User to prove them wrong.

# agreeing

@agree-short | Đồng ý thật nhanh | Đáp ngắn để cho thấy mình cũng vậy.
So do I. = Mình cũng thế. | V sodoi
Neither do I. = Mình cũng không. | V sodoi
I am, too. = Mình cũng vậy. | V metoo
I completely agree! = Mình hoàn toàn đồng ý! | V opinions
* Đáp lại một điều người kia thích
* Đáp lại một điều người kia không thích

@agree-but | Nói khác ý cho nhẹ | Không đồng ý mà không làm người kia mất vui.
I like the color, though. = Nhưng mà mình thích màu đó. | V though
Yeah, they're expensive, though. = Ừ, nhưng mà chúng đắt. | V though
I'm sorry but I don't agree. = Xin lỗi, nhưng mình không đồng ý. | V opinions
It's fine that you disagree. = Bạn không đồng ý cũng không sao. | V cheerup
* Khen một điểm trước khi chê một điểm
* Nói không đồng ý một cách lịch sự

? a friend shopping for clothes with the User | They love everything they pick up and ask what the User thinks of each thing, even the ugly ones.

# recommending

@recommend-ask | Hỏi và gợi ý một chỗ | Xin gợi ý, rồi gợi ý kèm lý do.
Which dish do you recommend? = Bạn gợi ý món nào? | V recommend
I want to see an unusual museum. = Mình muốn xem một bảo tàng khác lạ. | V l48
If you like sushi, you should go to SushiMaster. = Nếu thích sushi thì bạn nên tới SushiMaster. | V recommend
I recommend SushiMaster because it has the best sushi chef in the city. = Mình gợi ý SushiMaster vì ở đó có đầu bếp sushi giỏi nhất thành phố. | V recommend
* Gợi ý một quán bạn thích và nói lý do
* Nói bạn muốn xem gì, rồi xin một gợi ý

@recommend-share | Chia sẻ kinh nghiệm | Kể chỗ quen và khuyên cách tiện hơn.
Ooh, I know a great place. = Ồ, mình biết một chỗ hay lắm. | V b16
When I first started working here, I would go every day! = Hồi mới vào làm ở đây, ngày nào mình cũng tới! | V b16
You should take the train. = Bạn nên đi tàu. | V surprised
It's more dependable. = Đi vậy chắc chắn hơn. | V surprised
* Giới thiệu một chỗ bạn hay tới
* Khuyên cách đi tới đó và nói vì sao

? a visitor who has one free day in the User's city | They like food and quiet places, and ask why for every idea the User gives.

# guessing

@guess-future | Chuyện sắp tới | Hỏi và đoán chuyện chưa biết chắc.
What do you think will happen? = Bạn nghĩ chuyện gì sẽ xảy ra? | V unsure
I have no clue. = Mình chịu, không biết gì luôn. | V unsure
I doubt it. = Mình không nghĩ vậy đâu. | V maymust
It is unlikely that the economy will crash. = Khó có chuyện nền kinh tế sụp đổ. | V unsure
* Đoán một chuyện sẽ xảy ra tuần tới
* Nói một chuyện bạn không tin sẽ xảy ra

@guess-people | Đoán về người khác | Nói điều mình đoán mà không khẳng định quá.
She might have stayed home today. = Có thể hôm nay cô ấy ở nhà. | V maymust
She must be working there. = Chắc hẳn cô ấy đang làm ở đó. | V maymust
Maybe she's shy. = Có khi cô ấy ngại. | V u26
That suit looks expensive. = Bộ vest đó trông đắt tiền. | V u28
* Đoán vì sao một người bạn chưa tới
* Đoán nghề của một người lạ và nói lý do

? a friend waiting with the User at a café | A third friend is an hour late and does not answer the phone. They keep asking what the User thinks has happened.

# storytelling

@story-what | Kể chuyện gì đã xảy ra | Dựng cảnh, rồi kể lúc bất ngờ.
I was minding my own business. = Lúc đó mình đang lo việc của mình thôi. | V l42
Then suddenly, I heard a woman yelling. = Rồi đột nhiên mình nghe một phụ nữ la lên. | V l42
While I was running, I tripped and fell. = Đang chạy thì mình vấp ngã. | V l42
Then, when did you hurt yourself? = Vậy bạn bị đau lúc nào? | V l42
* Kể bạn đang làm gì khi có chuyện
* Kể chuyện bất ngờ xảy ra sau đó

@story-hook | Giữ người nghe | Mở chuyện cho tò mò và đáp khi nghe người khác kể.
You know what someone told me? = Bạn biết có người nói gì với mình không? | V b20
It was awful. = Tệ kinh khủng. | V u3
For a minute, my whole life passed before my eyes. = Trong một phút, cả đời mình lướt qua trước mắt. | V b30
That is really amazing! = Thật đáng kinh ngạc! | V b12
* Mở đầu một câu chuyện cho người kia tò mò
* Đáp lại một chuyện người kia kể

? a friend who loves a good story | They ask about the strangest thing that has happened to the User this year, and stop them often to ask what came next.

# passing-on

@pass-said | Kể lại lời người khác | Thuật lại điều người khác nói và hỏi.
Did you hear about Tom? = Bạn nghe chuyện của Tom chưa? | V gossip
I heard that Tom got into trouble. = Mình nghe nói Tom gặp rắc rối. | V gossip
He asked me if I liked pizza. = Anh ấy hỏi mình có thích pizza không. | V reported
She asked me where I was going. = Cô ấy hỏi mình đang đi đâu. | V reported
* Kể lại một câu hỏi ai đó vừa hỏi bạn
* Kể một tin bạn nghe được về người quen

@pass-secret | Giữ bí mật | Hứa không kể và dừng chuyện đồn đại.
He told me not to tell anyone. = Anh ấy dặn mình đừng kể với ai. | V b21
I won't tell anyone. = Mình sẽ không kể với ai đâu. | V b21
We shouldn't gossip. = Mình không nên nói chuyện sau lưng người khác. | V u1
That's how rumors start. = Tin đồn bắt đầu từ đó đấy. | V u1
* Hứa giữ bí mật cho người kia
* Khéo léo dừng một chuyện đồn đại

? a coworker who loves to gossip | They have heard something about a friend of the User and want to know if it is true. The friend asked the User to keep it secret.

# big-news

@news-good | Báo tin vui | Báo tin lớn và chúc mừng người khác.
Have you heard the news? = Bạn nghe tin gì chưa? | V u1
Now I have some really big news! = Giờ mình có một tin cực lớn đây! | V l52
That is amazing! = Tuyệt vời quá! | V l52
I'm sure your family is very proud. = Chắc gia đình bạn tự hào lắm. | V l52
* Báo một tin vui của bạn
* Chúc mừng tin vui của người kia

@news-bad | Nghe tin buồn | Hỏi thẳng và đáp lại khi nghe tin không hay.
Okay, give it to me straight. = Được rồi, cứ nói thẳng với mình đi. | V sugarcoat
That is bad news. = Đúng là tin không vui. | V b12
That's so sad. = Buồn quá. | V b14
You could have broken the news to me a bit easier. = Bạn báo tin nhẹ nhàng hơn một chút cũng được mà. | V sugarcoat
* Nhờ người kia nói thẳng một tin xấu
* Đáp lại một tin buồn

? a close friend with two pieces of news, one good and one bad | They tell the good one first, then find it hard to say the bad one: they are moving to another country.

# then-and-now

@then-used-to | Hồi trước | Kể việc ngày xưa hay làm, giờ không còn.
I used to sing. = Hồi trước mình có hát. | V b16
You know, I used to dream of being a nurse. = Bạn biết không, hồi trước mình mơ làm y tá. | V b30
When we were little girls, we could speed walk all day! = Hồi còn bé, tụi mình đi bộ nhanh cả ngày được! | V ubreak
Why don't you sing again? = Sao bạn không hát lại đi? | V b16
* Kể một việc hồi nhỏ bạn hay làm
* Nói một ước mơ cũ của bạn

@then-change | Mình đã thay đổi | Nhìn lại một năm và kể bước ngoặt.
Looking back over the past year, I've done so many amazing things! = Nhìn lại năm qua, mình đã làm được bao nhiêu điều tuyệt vời! | V l52
I had to make a change. = Mình buộc phải thay đổi. | V l52
So, I took some chances. = Thế là mình đánh liều vài lần. | V l52
Sometimes I failed. = Có lúc mình thất bại. | V l52
* Kể hai điều bạn đã làm được trong năm qua
* Kể một lần bạn dám thử

? a classmate the User has not seen for ten years | They meet by chance on the street and want to know what has changed, and what the User still does.

# owning-up

@own-regret | Nhận lỗi | Nói rõ mình sai ở đâu, và đáng lẽ nên làm gì.
I regret what I said yesterday. = Mình hối hận về điều đã nói hôm qua. | V regret
It was not fair. = Như vậy là không công bằng. | V regret
I was late for work today. = Hôm nay mình đi làm trễ. | V regret
I should have woken up earlier. = Đáng lẽ mình nên dậy sớm hơn. | V regret
* Nhận một lỗi nhỏ gần đây của bạn
* Nói đáng lẽ bạn nên làm gì

@own-explain | Khi ai đó giận | Nói mình đã lo, và giải thích vì sao không báo.
I was so worried about you. = Mình đã lo cho bạn lắm. | V could
You should have called! = Đáng lẽ bạn phải gọi chứ! | V could
Why didn't you say something? = Sao bạn không nói gì? | V ubreak
I would have called, but there was no phone service. = Mình định gọi rồi, nhưng không có sóng điện thoại. | V could
* Giải thích vì sao bạn không gọi
* Nói bạn đã lo cho người kia

? a friend who waited two hours for the User last night | They are hurt because the User never called. They calm down only when the User owns up and explains.

# comforting

@comfort-loss | Chia buồn | Nói lời chia buồn ngắn và chân thành.
I am sorry for your loss. = Mình xin chia buồn với bạn. | V condolences
My heartfelt condolences. = Xin gửi lời chia buồn chân thành. | V condolences
This sad news breaks my heart. = Tin buồn này làm mình đau lòng quá. | V condolences
I miss her a lot. = Mình nhớ bà ấy nhiều lắm. | V condolences
* Chia buồn với một người vừa mất người thân
* Nói bạn nhớ một người

@comfort-help | Ở bên cạnh | Trấn an và đề nghị giúp mà không ép.
That wasn't very nice. = Làm vậy không hay chút nào. | V saytell
I'm sure you're fine. = Mình tin là bạn ổn thôi. | V b30
If you need help, I can help. = Nếu bạn cần, mình giúp được. | V l47
You can trust me. = Bạn tin mình được mà. | V l47
* Trấn an một người đang lo
* Đề nghị giúp một việc cụ thể

? a friend who has just lost their grandmother | They answer slowly and do not want advice. They open up when the User listens and offers simple help.

# setting-limits

@limit-no | Từ chối khéo | Từ chối lời mời hay lời nhờ mà vẫn ấm áp.
Can you join us for dinner Saturday? = Thứ Bảy bạn ăn tối với tụi mình được không? | V sayno
But I already have plans. = Nhưng mình có hẹn trước rồi. | V b27
I wish I could. = Ước gì mình giúp được. | V l43
I'm too busy. = Mình bận quá. | V l43
* Từ chối một lời mời cuối tuần
* Từ chối một việc nhờ và nói lý do

@limit-stop | Nói điều làm mình khó chịu | Nhờ dừng lại, rồi làm hòa.
Would you mind being more quiet? = Bạn nói nhỏ hơn chút được không? | V b19
Are you making fun of me? = Bạn đang trêu mình đấy à? | V u26
That's no reason to lash out at me. = Đó đâu phải lý do để trút giận lên mình. | V cheerup
Can we shake hands and agree to disagree? = Mình bắt tay và tôn trọng ý kiến khác nhau nhé? | V cheerup
* Nhờ ai đó dừng một việc làm bạn phiền
* Làm hòa sau khi cãi nhau

? a housemate who plays loud music and always asks for favors | Tonight they want the User to cook for ten guests. They push a little before they accept a no.

# wishes-regrets

@wish-now | Ước gì | Nói điều mình ước và điều mình thích hơn.
I wish you were here. = Ước gì bạn ở đây. | V wish
I wish I could fly. = Ước gì mình biết bay. | V wish
I would love to be a dog trainer. = Mình rất muốn làm người huấn luyện chó. | V b30
If I had to choose, I'd rather be born a superhero. = Nếu phải chọn, mình thà sinh ra đã là siêu anh hùng. | V b24
* Nói hai điều bạn ước
* Nói một nghề bạn rất muốn thử

@wish-past | Giá như | Nói điều mình tiếc và chuyện đáng lẽ đã khác.
I regret that purchase. = Mình tiếc vì đã mua món đó. | V regret
It was a huge waste of money. = Phí tiền kinh khủng. | V regret
I wish I had brought my camera. = Giá mà mình mang theo máy ảnh. | V wish
If I had studied, I would have passed the test. = Nếu chịu học thì mình đã đậu rồi. | V ifpast
* Kể một món đồ bạn tiếc vì đã mua
* Nói nếu làm khác đi thì đã ra sao

? a friend talking with the User late at night on a balcony | They ask what the User would change about the past, and what they would do if anything were possible.
`;
