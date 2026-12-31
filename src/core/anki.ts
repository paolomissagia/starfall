/** The Anki package of a level, which scripts/anki.mjs makes and the website serves at its root. */
export function ankiFileName({ language, name, speakers }: { language: string; name: string; speakers: string }): string {
  return `${[language, name, speakers].join('-').toLowerCase().replace(/\s+/g, '-')}.apkg`;
}
