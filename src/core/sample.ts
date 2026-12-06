import type { Card } from './parser';

/** Built-in decks to try without importing anything. */
export interface SampleDeck {
  /** Stable id, prefixed so it can never collide with a saved deck's id. */
  id: string;
  name: string;
  /** Short line shown on the picker. */
  blurb: string;
  cards: Card[];
}

export const SAMPLE_PREFIX = 'sample-';

function deck(code: string, name: string, blurb: string, pairs: [string, string][]): SampleDeck {
  return { id: SAMPLE_PREFIX + code, name, blurb, cards: pairs.map(([front, back]) => ({ front, back })) };
}

export const SAMPLES: SampleDeck[] = [
  deck('es', 'Spanish basics', 'hola, gracias, estrella…', [
    ['hola', 'hello'],
    ['adiós', 'goodbye'],
    ['gracias', 'thank you'],
    ['por favor', 'please'],
    ['sí', 'yes'],
    ['agua', 'water'],
    ['casa', 'house'],
    ['perro', 'dog'],
    ['gato', 'cat'],
    ['libro', 'book'],
    ['rojo', 'red'],
    ['verde', 'green'],
    ['grande', 'big'],
    ['pequeño', 'small'],
    ['comer', '(to) eat'],
    ['beber', '(to) drink'],
    ['dormir', '(to) sleep'],
    ['mañana', 'tomorrow; morning'],
    ['ayer', 'yesterday'],
    ['siempre', 'always'],
    ['nunca', 'never'],
    ['amigo', 'friend'],
    ['ciudad', 'city'],
    ['estrella', 'star'],
  ]),
  deck('it', 'Italian basics', 'ciao, grazie, stella…', [
    ['ciao', 'hello; goodbye'],
    ['arrivederci', 'goodbye'],
    ['grazie', 'thank you'],
    ['per favore', 'please'],
    ['sì', 'yes'],
    ['acqua', 'water'],
    ['casa', 'house'],
    ['cane', 'dog'],
    ['gatto', 'cat'],
    ['libro', 'book'],
    ['rosso', 'red'],
    ['verde', 'green'],
    ['grande', 'big'],
    ['piccolo', 'small'],
    ['mangiare', '(to) eat'],
    ['bere', '(to) drink'],
    ['dormire', '(to) sleep'],
    ['domani', 'tomorrow'],
    ['ieri', 'yesterday'],
    ['sempre', 'always'],
    ['mai', 'never'],
    ['amico', 'friend'],
    ['città', 'city'],
    ['stella', 'star'],
  ]),
  deck('fr', 'French basics', 'bonjour, merci, étoile…', [
    ['bonjour', 'hello'],
    ['au revoir', 'goodbye'],
    ['merci', 'thank you'],
    ["s'il vous plaît", 'please'],
    ['oui', 'yes'],
    ['eau', 'water'],
    ['maison', 'house'],
    ['chien', 'dog'],
    ['chat', 'cat'],
    ['livre', 'book'],
    ['rouge', 'red'],
    ['vert', 'green'],
    ['grand', 'big'],
    ['petit', 'small'],
    ['manger', '(to) eat'],
    ['boire', '(to) drink'],
    ['dormir', '(to) sleep'],
    ['demain', 'tomorrow'],
    ['hier', 'yesterday'],
    ['toujours', 'always'],
    ['jamais', 'never'],
    ['ami', 'friend'],
    ['ville', 'city'],
    ['étoile', 'star'],
  ]),
];

export function isSampleId(id: string | undefined): boolean {
  return !!id && id.startsWith(SAMPLE_PREFIX);
}
