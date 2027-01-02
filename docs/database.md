# The database

Postgres, described by `apps/backend/prisma/schema.prisma`. This page holds the rules for changing it, and why they are there. `apps/backend/test/database-rules.spec.ts` reads the migrated database and fails when one that Postgres can tell by itself is broken.

## What is where

| Part     | Tables                                                                                                            |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| Users    | `User`, `RefreshToken`                                                                                            |
| Lessons  | `LearningPath` → `PathStage` → `PathTopic` → `CatalogLesson`, and `UserLesson` for those a model wrote for a User |
| Language | `Sentence`, `Word`                                                                                                |
| Joins    | `LessonSentence` (lesson, sentence), `TopicWord` (topic, word), `WordSentence` (word, its examples)               |
| Learning | `Conversation` with its `Turn`s, `Note`s, `Report` and `SaidSentence`s; `LearnerItem`, `Mistake`                  |
| Progress | `LessonAchievement`, `TopicTestPass`                                                                              |
| Meetings | `Meeting`, `MeetingLine`                                                                                          |

A sentence and a word are stored once, however many lessons and topics have them. A word is one meaning: "check" on a table and "check" to pay with are two rows. Members see the words of a topic once it has a published lesson.

## Rules

1. **Every table has a primary key**, a UUID v7 named `id`, or the keys it joins. Version 7 sorts by time, so new rows go to the end of the index.
2. **What points at a row is a foreign key**, one column for each kind of row. No text such as `topic:<id>`: it can point at nothing. When only one of several may be set, a `CHECK` says so.
3. **Every foreign key has an index that begins with it.** Postgres does not make one, and without it deleting a row reads the whole other table.
4. **Say what deleting does.** `Cascade` for what belongs to the row, `Restrict` for what a User's history needs, `SetNull` for what can be missing.
5. **Times are `timestamp(3)` in UTC**, the type Prisma makes for `DateTime`. Postgres advises `timestamptz`, but `@prisma/adapter-pg` 7.10.1 drops the offset it gets instead of converting, so a session outside UTC would read wrong times. Look again when the driver changes.
6. **A rule of the data is in the database too**, as `NOT NULL`, `UNIQUE` or `CHECK`. Prisma cannot describe a `CHECK` in the schema file: write it in the migration, and test that it refuses.
7. **A list that grows with use comes in pages**, by a cursor and never by an offset, which reads all it skips.
8. **What is slow to work out is stored, and can be worked out again.** The measures of a `Conversation` come from its `Turn`s; a `measuredAt` of null means they are due.
9. **JSON only for what is written once and read whole**: Reports, minutes, `UserLesson.content`. What is searched, counted or pointed at gets columns.
10. **An index needs a query that is slow without it.** Each one slows every write.

## Changing it

The old backend runs while a migration does. So a change that takes something away comes in two deploys:

1. Add the new, copy the old into it, and mark the old `@ignore` in the schema.
2. Once that is out, drop the old in a later migration.

Waiting to be dropped: `Conversation.lessonId` and `LessonMilestone`, replaced in `20270102120000_words_sentences_lessons`.

Test a migration that moves data on a database with old rows, as `apps/backend/test/words-migration.spec.ts` does.
