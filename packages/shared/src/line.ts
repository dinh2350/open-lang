import { z } from 'zod';

/** One line of text: a break would reach the tutor as a line of its own. */
export const line = (maxLength: number) =>
  z
    .string()
    .trim()
    .min(1, { error: 'Không được để trống.' })
    .max(maxLength, { error: `Dài nhất ${String(maxLength)} ký tự.` })
    .regex(/^[^\r\n\u2028\u2029]*$/, { error: 'Không được xuống dòng.' });
