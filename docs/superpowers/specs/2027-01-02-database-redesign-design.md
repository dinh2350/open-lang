# Database redesign: words, sentences, lessons, and stored progress

The owner asked for a review of the whole database and left the decisions to the builder ("tự ra quyết định cho DB tốt nhất"), with research where unsure.

## What was measured

On a copy with 500 more Users, 42,865 Conversations and 2.57 million Turns, signed in as a User with 365 lessons (this machine, made-up data):

| Request                | Time                                                                    |
| ---------------------- | ----------------------------------------------------------------------- |
| `GET /learner/lessons` | 1.1 s, of which Postgres about 5 ms; the rest blocks Node for everybody |
| `GET /conversations`   | 75 ms, all Turns read to add up the durations                           |
| every other one tried  | under 25 ms                                                             |

After the change, on data made the same way: `/learner/lessons` takes about 50 ms and `/conversations` 4 to 9 ms. The first request of that User took 1.3 s, once, to measure their 365 old lessons. The migration itself took 0.9 s, and importing the six files with 6,848 words 3.4 s.

An index on `LearnerItem(userId, dueAt)` took a query from 0.38 to 0.18 ms: not worth its upkeep.

## Decisions

1. **`Sentence`, `Word` and `CatalogLesson` are tables of their own**, joined by `LessonSentence`, `WordSentence` and `TopicWord`. A sentence is stored once: 2,664 of those in role plays were copies. Changing one changes every lesson that has it; the editor says how many, and can change it for one lesson alone.
2. **What a User said alone is stored per Conversation** (`SaidSentence`), with its duration and speaking time, once it is over. A Conversation not measured yet (`measuredAt` null) is measured when something first asks, so old ones need no script, and a lost end marker loses nothing.
3. **One foreign key for each kind of lesson** on `Conversation` (`catalogLessonId`, `testTopicId`, `userLessonId`), at most one set, by a `CHECK`. Milestones become two tables, one for lessons and one for topic tests. A text id with a prefix can point at nothing; GitLab's guide on polymorphic associations gives the same reason.
4. **`User.learningPath` gets a foreign key to `LearningPath.slug`.** The slug is unique and never changes, so the API stays as it is.
5. **`CHECK` constraints** for rules the code already has. Prisma 7.10 cannot describe them in the schema, so they are in the migration.
6. **Lists of Conversations and Meetings come in pages**, by a cursor. The days in a row and the points were counted from the whole list, so they get a request of their own, `GET /learner/habit`: when each lesson that counts was, and how long. Meetings are asked for by kind, so a page is full. The list of Users (106 KB for 531) and of learned items (5 ms for 2,003) stay whole.
7. **Expired refresh tokens are deleted** when their User signs in. A revoked one stays until it expires, as reuse of it has to be noticed.
8. **Times stay `timestamp(3)` in UTC.** Postgres advises `timestamptz`, but `@prisma/adapter-pg` 7.10.1 replaces the offset with `+00:00` instead of converting (`normalize_timestamptz`), so a session outside UTC would read wrong times silently.
9. **JSON stays** for what a model writes once and is always read whole: Reports, minutes, `UserLesson.content`.
10. **Not now:** partitions, caches, read replicas. Neon's free plan holds 1 GB; a lesson of 60 Turns takes about 15 KB.

## Deploying

The old backend runs while the migration does, so nothing it uses goes away: `Conversation.lessonId` and the old `LessonMilestone` stay, ignored by Prisma, until a later migration drops them. `CatalogLesson.sentences` can go at once: no deployed backend has that table.

## Keeping it so

`docs/database.md` holds the rules. A test reads the migrated database and fails on a table without a primary key, a foreign key without an index, and a time of another type.

## Tests

- Unit and integration (`pnpm check`): contracts, services against Postgres, the migration on a database with old rows, the rules above, the pages.
- End to end: an Admin edits a shared sentence and a word, a Member reads words in Kho từ and is quizzed, history shows more.
