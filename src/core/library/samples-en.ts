import { createCollection } from './collection';

/**
 * Small decks to try the game with. One card a line: `number|word|English`.
 * As in every collection, never change or reuse a card's number.
 */
export const SAMPLES_EN = createCollection('samples-en', 'Sample decks', 'For English speakers', 'front', [
  [
    'es',
    'Spanish basics',
    `
1|hola|hello
2|adiós|goodbye
3|gracias|thank you
4|por favor|please
5|sí|yes
6|agua|water
7|casa|house
8|perro|dog
9|gato|cat
10|libro|book
11|rojo|red
12|verde|green
13|grande|big
14|pequeño|small
15|comer|(to) eat
16|beber|(to) drink
17|dormir|(to) sleep
18|mañana|tomorrow
19|ayer|yesterday
20|siempre|always
21|nunca|never
22|amigo|friend
23|ciudad|city
24|estrella|star
`,
  ],
  [
    'it',
    'Italian basics',
    `
1|ciao|hello
2|arrivederci|goodbye
3|grazie|thank you
4|per favore|please
5|sì|yes
6|acqua|water
7|casa|house
8|cane|dog
9|gatto|cat
10|libro|book
11|rosso|red
12|verde|green
13|grande|big
14|piccolo|small
15|mangiare|(to) eat
16|bere|(to) drink
17|dormire|(to) sleep
18|domani|tomorrow
19|ieri|yesterday
20|sempre|always
21|mai|never
22|amico|friend
23|città|city
24|stella|star
`,
  ],
  [
    'fr',
    'French basics',
    `
1|bonjour|hello
2|au revoir|goodbye
3|merci|thank you
4|s'il vous plaît|please
5|oui|yes
6|eau|water
7|maison|house
8|chien|dog
9|chat|cat
10|livre|book
11|rouge|red
12|vert|green
13|grand|big
14|petit|small
15|manger|(to) eat
16|boire|(to) drink
17|dormir|(to) sleep
18|demain|tomorrow
19|hier|yesterday
20|toujours|always
21|jamais|never
22|ami|friend
23|ville|city
24|étoile|star
`,
  ],
]);
