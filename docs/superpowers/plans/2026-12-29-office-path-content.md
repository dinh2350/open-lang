# Office path content plan

**Goal:** give the 15 draft topics lessons made only of sentences quoted from
the sources, and replace the 11 newly written sentences.

**Spec:** `docs/superpowers/specs/2026-12-29-office-path-design.html`. The human
approved this follow-up in the conversation on 2026-12-29.

## Decisions

- A new sentence is word for word from VOA Learning English (public domain) or
  the FHI 360 packet (CC BY 4.0). Sources under CC BY-SA are no longer used for
  sentences, so the `new` origin and those sources are gone.
- Each sentence was compared by script with the text of its source page. The
  pages are not kept in the repository, so the comparison is not a test.
- The path page no longer has a draft state, since every topic is open.
- An English teacher still has to review the sentences, the translations and the
  stages: `docs/content-review/duyet-noi-dung-van-phong.xlsx`.

## Tasks

- [x] Tests first: 72 lessons, 24 topics in order, 182 quoted and 10 adapted
      sentences, no sentence twice, no draft list.
- [x] Lessons, sources and credits; remove the draft state.
- [x] Review sheet for the teacher.
- [x] Checks, Sonar and end-to-end tests.
