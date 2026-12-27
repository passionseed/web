/** Thai vowels and tone marks that sit above or below a letter and take no width. */
const NO_WIDTH = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g;
export const width = (text: string) => text.replace(NO_WIDTH, "").length;

/** Breaks a line at its spaces so no part is wider than `max` letters. SVG text does not wrap by itself. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last !== undefined && width(last) + 1 + width(word) <= max) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
