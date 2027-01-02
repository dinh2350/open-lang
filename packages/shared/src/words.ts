import { z } from 'zod';
import { line } from './line.ts';

export const partOfSpeechSchema = z.enum([
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'preposition',
  'conjunction',
  'determiner',
  'number',
  'interjection',
  'phrase',
  'phrasal_verb',
  'idiom',
]);

export type PartOfSpeech = z.infer<typeof partOfSpeechSchema>;

/** What each part of speech is called in Vietnamese. */
export const PART_OF_SPEECH_NAMES: Readonly<Record<PartOfSpeech, string>> = {
  noun: 'danh từ',
  verb: 'động từ',
  adjective: 'tính từ',
  adverb: 'trạng từ',
  pronoun: 'đại từ',
  preposition: 'giới từ',
  conjunction: 'liên từ',
  determiner: 'từ hạn định',
  number: 'số',
  interjection: 'thán từ',
  phrase: 'cụm từ',
  phrasal_verb: 'cụm động từ',
  idiom: 'thành ngữ',
};

/** What an Admin writes of a word, in one of its meanings. */
export const wordDraftSchema = z.object({
  english: line(80),
  partOfSpeech: partOfSpeechSchema,
  /** How an American says it, in the IPA, without slashes. */
  ipa: line(120).optional(),
  meaning: line(120),
  /** A sentence with the word in it. */
  example: z.object({ english: line(200), meaning: line(200) }).optional(),
});

export type WordDraft = z.infer<typeof wordDraftSchema>;

/** A word of a topic, as a Member reads it. */
export const wordSchema = wordDraftSchema.extend({ id: z.string().min(1) });

export type Word = z.infer<typeof wordSchema>;

/** Body of the response with the words of one topic. */
export const topicWordsSchema = z.object({
  title: z.string().min(1),
  words: z.array(wordSchema).min(1),
});

export type TopicWords = z.infer<typeof topicWordsSchema>;

/** Body of the response that lists the topics that have words, by their place. */
export const wordTopicsSchema = z.object({
  paths: z.array(
    z.object({
      slug: z.string().min(1),
      title: z.string().min(1),
      stages: z
        .array(
          z.object({
            id: z.string().min(1),
            title: z.string().min(1),
            topics: z
              .array(
                z.object({
                  id: z.string().min(1),
                  title: z.string().min(1),
                  wordCount: z.number().int().min(1),
                }),
              )
              .min(1),
          }),
        )
        .min(1),
    }),
  ),
});

export type WordTopics = z.infer<typeof wordTopicsSchema>;

/** A word as an Admin sees it. */
export const adminWordSchema = wordSchema.extend({
  isReviewed: z.boolean(),
  /** How many topics have it: a change is seen in all of them. */
  topicCount: z.number().int().min(1),
});

export type AdminWord = z.infer<typeof adminWordSchema>;

/** Body of a request that saves a word. */
export const saveWordRequestSchema = z.object({
  word: wordDraftSchema,
  isReviewed: z.boolean(),
});

export type SaveWordRequest = z.infer<typeof saveWordRequestSchema>;
