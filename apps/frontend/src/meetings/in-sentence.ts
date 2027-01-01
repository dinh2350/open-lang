/** A name such as "Tiếng Anh" as it reads inside a sentence: "tiếng Anh". */
export function inSentence(name: string): string {
  return `${name.charAt(0).toLowerCase()}${name.slice(1)}`;
}
