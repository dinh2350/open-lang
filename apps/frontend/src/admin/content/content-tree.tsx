import { Link } from '@astryxdesign/core/Link';
import type { AdminPath, AdminStage, LessonCounts } from '@open-lang/shared';
import { type ReactNode, useId, useState } from 'react';
import { type Part, pathCounts, placeOfTopic, stageCounts } from './part';
import { PartMenu } from './part-menu';

/** How many of the lessons are out, as "3/8". */
function Count({ counts }: { readonly counts: LessonCounts }) {
  const { published, lessons } = counts;
  return (
    <span className="part-count">
      <span aria-hidden>{`${String(published)}/${String(lessons)}`}</span>
      <span className="part-count-words">
        {`, đã xuất bản ${String(published)} trên ${String(lessons)} bài`}
      </span>
    </span>
  );
}

/** A part that unfolds to what it holds: only then is that drawn. */
function Fold({
  part,
  isOpenAtFirst,
  menu,
  children,
}: {
  readonly part: Part;
  readonly isOpenAtFirst: boolean;
  readonly menu: ReactNode;
  readonly children: ReactNode;
}) {
  const [chosen, setChosen] = useState<boolean | null>(null);
  const isOpen = chosen ?? isOpenAtFirst;
  const insideId = useId();
  return (
    <li>
      <div className="part-row">
        <button
          type="button"
          className="part-name part-fold"
          aria-expanded={isOpen}
          aria-controls={isOpen ? insideId : undefined}
          onClick={() => {
            setChosen(!isOpen);
          }}
        >
          <span className="part-title">{part.title}</span>
          <Count counts={part.counts} />
        </button>
        {menu}
      </div>
      {isOpen && (
        <ul id={insideId} className="parts">
          {children}
        </ul>
      )}
    </li>
  );
}

/** Every path, its stages and their topics; a topic opens beside them. */
export function ContentTree({
  paths,
  topicId,
}: {
  readonly paths: readonly AdminPath[];
  /** The topic that is open. */
  readonly topicId: string | undefined;
}) {
  const open = placeOfTopic(paths, topicId);
  const siblings = paths.map(({ id }) => id);
  return (
    <ul className="parts" aria-label="Mọi lộ trình">
      {paths.map((path) => {
        const part: Part = {
          level: 'path',
          id: path.id,
          title: path.title,
          counts: pathCounts(path),
          siblings,
        };
        const { title, audience, kind } = path;
        return (
          <Fold
            key={path.id}
            part={part}
            isOpenAtFirst={open?.path.id === path.id}
            menu={
              <PartMenu
                part={part}
                edit={{
                  level: 'path',
                  id: path.id,
                  values: { title, audience, kind },
                }}
                add={{ level: 'stage', parentId: path.id }}
              />
            }
          >
            {path.stages.map((stage) => (
              <StageFold
                key={stage.id}
                stage={stage}
                siblings={path.stages.map(({ id }) => id)}
                topicId={topicId}
                isOpenAtFirst={open?.stage.id === stage.id}
              />
            ))}
          </Fold>
        );
      })}
    </ul>
  );
}

function StageFold({
  stage,
  siblings,
  topicId,
  isOpenAtFirst,
}: {
  readonly stage: AdminStage;
  readonly siblings: readonly string[];
  readonly topicId: string | undefined;
  readonly isOpenAtFirst: boolean;
}) {
  const { id, title, intro, support, topics } = stage;
  const part: Part = {
    level: 'stage',
    id,
    title,
    counts: stageCounts(stage),
    siblings,
  };
  const values = { title, intro, support: String(support) };
  return (
    <Fold
      part={part}
      isOpenAtFirst={isOpenAtFirst}
      menu={
        <PartMenu
          part={part}
          edit={{ level: 'stage', id, values }}
          add={{ level: 'topic', parentId: id }}
        />
      }
    >
      {topics.map((topic) => (
        <li key={topic.id} className="part-row">
          <Link
            href={`/admin/content/${topic.id}`}
            className="part-name"
            aria-current={topic.id === topicId ? 'page' : undefined}
          >
            <span className="part-name-in">
              <span className="part-title">{topic.title}</span>
              <Count counts={topic.counts} />
            </span>
          </Link>
          <PartMenu
            part={{
              level: 'topic',
              id: topic.id,
              title: topic.title,
              counts: topic.counts,
              siblings: topics.map((other) => other.id),
            }}
            edit={{
              level: 'topic',
              id: topic.id,
              values: { title: topic.title, reference: topic.reference ?? '' },
            }}
          />
        </li>
      ))}
    </Fold>
  );
}
