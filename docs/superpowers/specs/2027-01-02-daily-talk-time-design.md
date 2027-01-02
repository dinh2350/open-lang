# A daily limit on talking with the tutor

Since 2027-01-02 anyone can register on the live site, and LiveKit's free plan gives 1,000 minutes of Conversation a month for everyone together ([docs/deploy.md](../../deploy.md)). The owner approved this design the same day: 10 minutes a day for each Member, none for an Admin.

## What a Member sees

- **Before:** "Hôm nay còn 7 phút nói chuyện." on the Start panel.
- **One minute left:** the lesson says so.
- **Time is up:** the tutor says goodbye and the lesson ends as with Kết thúc, with its Notes and Report.
- **After that:** everything that starts a Conversation is off, with a line that says to come back tomorrow. Nghe và chép, Kho từ and Làm đố stay.

## Approaches

| Approach                                                            | Trade-off                                                |
| ------------------------------------------------------------------- | -------------------------------------------------------- |
| **The backend checks before a Room Token, the Agent ends** (chosen) | Holds whatever the browser does. Both services change.   |
| Only check at the start                                             | One Conversation left open could still use up the month. |
| Only count in the browser                                           | Closing or changing the page gets around it.             |

## Decisions

1. **`DAILY_TALK_MINUTES` on the backend.** Unset means no limit, as on a developer's machine. `render.yaml` sets 10.
2. **A day starts at 00:00 in Vietnam.** A Conversation counts whole for the day it started.
3. **Time runs from the first Turn to the end marker,** silence included, as LiveKit counts that too. A Conversation the Agent never spoke in counts nothing, so a blocked microphone costs no time. Without an end marker it counts to now while Turns keep coming, and to its last Turn after 5 quiet minutes, when the Agent must have crashed.
4. **Less than 30 seconds left counts as none:** too short to say anything.
5. **`POST /api/token` answers `429` with `errorCode: TALK_TIME_USED_UP`,** and records no Conversation.
6. **The Agent gets `talkSeconds` in the learner brief.** It asks the tutor to say goodbye 20 seconds before the end, then deletes the room, which ends the lesson in the browser as well. An Agent that does not know the field ignores it.
7. **`GET /api/talk-time`** gives `{ leftSeconds }`, `null` for no limit.

## Known gaps

- Several Conversations at once each get what was left when they started. They all count afterwards.
- One person with several accounts gets the time of each. A limit for the whole app is the next step if that happens.
- Hỏi gia sư, which is text and uses no LiveKit minutes, has no limit.

## Steps and tests

1. Shared contract and environment. 2. Backend: counting, endpoint, refusal, brief (integration, with Postgres). 3. Agent: goodbye and end (the real job with fake timers). 4. Start panel, refusal, one-minute notice (frontend). 5. End to end: a Member who has used the day's time cannot start, and a short limit ends a lesson. 6. `render.yaml`, `docs/deploy.md`.
