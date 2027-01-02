import {
  type AdminWord,
  adminWordSchema,
  type Word,
  type WordDraft,
  wordSchema,
} from '@open-lang/shared';
import type { Prisma } from '../generated/prisma/client.js';

/** A word with the first sentence that shows it. */
export const WITH_EXAMPLE = {
  examples: {
    orderBy: { position: 'asc' },
    take: 1,
    select: { sentence: { select: { english: true, meaning: true } } },
  },
} satisfies Prisma.WordInclude;

type WordRow = Prisma.WordGetPayload<{ include: typeof WITH_EXAMPLE }>;

const fieldsOf = ({ examples, ipa, ...word }: WordRow) => ({
  ...word,
  ipa: ipa ?? undefined,
  example: examples.at(0)?.sentence,
});

/** The stored word as a Member has it. */
export const toWord = (row: WordRow): Word => wordSchema.parse(fieldsOf(row));

/** The stored word as an Admin sees it. */
export const toAdminWord = (
  row: WordRow & { readonly _count: { readonly topics: number } },
): AdminWord =>
  adminWordSchema.parse({ ...fieldsOf(row), topicCount: row._count.topics });

/** What an Admin wrote of a word, as it is stored. */
export const toWordFields = ({
  english,
  partOfSpeech,
  ipa,
  meaning,
}: WordDraft) => ({ english, partOfSpeech, ipa: ipa ?? null, meaning });
