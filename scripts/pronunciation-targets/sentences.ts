import {
  LEARNING_PATHS,
  lessonsOfPath,
} from '../../packages/shared/src/index.ts';

// Every sentence of every learning path, as JSON, for targets.py.
const sentences = new Set(
  LEARNING_PATHS.flatMap((path) =>
    lessonsOfPath(path).flatMap((lesson) =>
      lesson.sentences.map(({ english }) => english),
    ),
  ),
);
console.log(JSON.stringify([...sentences]));
