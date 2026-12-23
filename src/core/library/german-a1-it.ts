import { createCollection } from './collection';

/**
 * German A1 vocabulary for Italian speakers. One card a line: `number|Italian|German`.
 *
 * Saved decks remember topics and cards by number, so never change or reuse
 * one. Fix a card's text in place, give a new card the topic's next free
 * number, and retire a removed card's number.
 *
 * Add a tip in parentheses only where it's required, such as when one Italian
 * word has two answers: "ciao (quando arrivi)" and "ciao (quando vai via)".
 */
export const GERMAN_A1_IT = createCollection('de-a1-it', 'German A1', 'For Italian speakers', 'back', [
  [
    '01',
    '01 Saluti e frasi utili',
    `
1|buongiorno|Guten Tag
2|buongiorno (di mattina)|Guten Morgen
3|buonasera|Guten Abend
4|buonanotte|Gute Nacht
5|ciao (quando arrivi)|Hallo
6|ciao (quando vai via)|Tschüss
7|arrivederci|Auf Wiedersehen
8|a presto|Bis bald
9|a domani|Bis morgen
10|grazie|Danke
11|grazie mille|Vielen Dank
12|per favore|Bitte
13|scusi|Entschuldigung
14|come va?|Wie geht's?
15|come sta?|Wie geht es Ihnen?
16|bene, grazie|Gut, danke.
17|come ti chiami?|Wie heißt du?
18|mi chiamo Anna|Ich heiße Anna.
19|piacere|Freut mich.
20|come, prego?|Wie bitte?
21|non capisco|Ich verstehe nicht.
22|non lo so|Ich weiß es nicht.
23|sì|Ja
24|no|Nein
25|benvenuto|Willkommen
26|buon appetito|Guten Appetit
27|salute!|Prost
28|buon compleanno|Alles Gute zum Geburtstag
29|buon fine settimana|Schönes Wochenende
30|signore|Herr
31|signora|Frau
32|il nome|der Vorname
33|il cognome|der Nachname
34|l'indirizzo|die Adresse
35|il numero di telefono|die Telefonnummer
36|l'età|das Alter
`,
  ],
  [
    '02',
    '02 Paesi e lingue',
    `
1|la Germania|Deutschland
2|l'Austria|Österreich
3|la Svizzera|die Schweiz
4|l'Italia|Italien
5|la Francia|Frankreich
6|la Spagna|Spanien
7|il Portogallo|Portugal
8|l'Inghilterra|England
9|la Grecia|Griechenland
10|la Turchia|die Türkei
11|la Polonia|Polen
12|i Paesi Bassi|die Niederlande
13|gli Stati Uniti|die USA
14|la Cina|China
15|il Giappone|Japan
16|l'Europa|Europa
17|il tedesco (lingua)|Deutsch
18|l'italiano (lingua)|Italienisch
19|l'inglese|Englisch
20|il francese|Französisch
21|lo spagnolo|Spanisch
22|l'italiano (persona)|der Italiener
23|l'italiana|die Italienerin
24|il tedesco (persona)|der Deutsche
25|la tedesca|die Deutsche
26|la lingua|die Sprache
27|il paese (nazione)|das Land
28|il paese (villaggio)|das Dorf
29|la città|die Stadt
30|la capitale|die Hauptstadt
31|il mondo|die Welt
32|la nazionalità|die Nationalität
33|parlare|sprechen
34|abitare|wohnen
`,
  ],
  [
    '03',
    '03 Famiglia e persone',
    `
1|la famiglia|die Familie
2|il padre|der Vater
3|la madre|die Mutter
4|i genitori|die Eltern
5|il figlio|der Sohn
6|la figlia|die Tochter
7|il bambino|das Kind
8|il neonato|das Baby
9|il fratello|der Bruder
10|la sorella|die Schwester
11|fratelli e sorelle|die Geschwister
12|il nonno|der Großvater
13|la nonna|die Großmutter
14|i nonni|die Großeltern
15|lo zio|der Onkel
16|la zia|die Tante
17|il cugino|der Cousin
18|la cugina|die Cousine
19|il marito|der Ehemann
20|la moglie|die Ehefrau
21|l'uomo|der Mann
22|la donna|die Frau
23|il ragazzo|der Junge
24|la ragazza|das Mädchen
25|l'amico|der Freund
26|l'amica|die Freundin
27|il vicino di casa|der Nachbar
28|la vicina di casa|die Nachbarin
29|la gente|die Leute
30|il compleanno|der Geburtstag
31|sposato|verheiratet
32|single|ledig
33|divorziato|geschieden
34|giovane|jung
35|vecchio|alt
`,
  ],
  [
    '04',
    '04 Cibo e bevande',
    `
1|il pane|das Brot
2|il panino|das Brötchen
3|il burro|die Butter
4|il formaggio|der Käse
5|la salsiccia|die Wurst
6|la carne|das Fleisch
7|il pesce|der Fisch
8|il pollo|das Hähnchen
9|l'uovo|das Ei
10|il riso|der Reis
11|la pasta|die Nudeln
12|la patata|die Kartoffel
13|la verdura|das Gemüse
14|la frutta|das Obst
15|la mela|der Apfel
16|la banana|die Banane
17|il pomodoro|die Tomate
18|l'insalata|der Salat
19|la torta|der Kuchen
20|lo zucchero|der Zucker
21|il sale|das Salz
22|l'acqua|das Wasser
23|il latte|die Milch
24|il caffè|der Kaffee
25|il tè|der Tee
26|il succo|der Saft
27|la birra|das Bier
28|il vino|der Wein
29|la colazione|das Frühstück
30|il pranzo|das Mittagessen
31|la cena|das Abendessen
32|fare colazione|frühstücken
33|mangiare|essen
34|bere|trinken
35|cucinare|kochen
36|il ristorante|das Restaurant
37|il conto|die Rechnung
38|pagare|bezahlen
39|buono (di sapore)|lecker
40|avere fame|Hunger haben
41|avere sete|Durst haben
`,
  ],
  [
    '05',
    '05 Casa e arredamento',
    `
1|la casa|das Haus
2|l'appartamento|die Wohnung
3|la stanza|das Zimmer
4|la cucina|die Küche
5|il bagno|das Bad
6|la camera da letto|das Schlafzimmer
7|il soggiorno|das Wohnzimmer
8|il balcone|der Balkon
9|il giardino|der Garten
10|il piano|der Stock
11|la scala|die Treppe
12|la porta|die Tür
13|la finestra|das Fenster
14|la parete|die Wand
15|il tavolo|der Tisch
16|la sedia|der Stuhl
17|il divano|das Sofa
18|il letto|das Bett
19|l'armadio|der Schrank
20|lo scaffale|das Regal
21|la lampada|die Lampe
22|il tappeto|der Teppich
23|il frigorifero|der Kühlschrank
24|il fornello|der Herd
25|la lavatrice|die Waschmaschine
26|la doccia|die Dusche
27|l'affitto|die Miete
28|prendere in affitto|mieten
29|traslocare|umziehen
30|pulire|putzen
31|mettere in ordine|aufräumen
32|luminoso|hell
33|buio|dunkel
34|grande|groß
35|piccolo|klein
36|nuovo|neu
37|comodo|bequem
`,
  ],
  [
    '06',
    '06 Tempo, calendario e meteo',
    `
1|lunedì|der Montag
2|martedì|der Dienstag
3|mercoledì|der Mittwoch
4|giovedì|der Donnerstag
5|venerdì|der Freitag
6|sabato|der Samstag
7|domenica|der Sonntag
8|gennaio|der Januar
9|febbraio|der Februar
10|marzo|der März
11|aprile|der April
12|maggio|der Mai
13|giugno|der Juni
14|luglio|der Juli
15|agosto|der August
16|settembre|der September
17|ottobre|der Oktober
18|novembre|der November
19|dicembre|der Dezember
20|la primavera|der Frühling
21|l'estate|der Sommer
22|l'autunno|der Herbst
23|l'inverno|der Winter
24|il giorno|der Tag
25|la settimana|die Woche
26|il fine settimana|das Wochenende
27|il mese|der Monat
28|l'anno|das Jahr
29|l'ora|die Stunde
30|il minuto|die Minute
31|l'orologio|die Uhr
32|la mattina|der Morgen
33|la mattinata|der Vormittag
34|il mezzogiorno|der Mittag
35|il pomeriggio|der Nachmittag
36|la sera|der Abend
37|la notte|die Nacht
38|oggi|heute
39|domani|morgen
40|ieri|gestern
41|dopodomani|übermorgen
42|adesso|jetzt
43|presto|früh
44|tardi|spät
45|sempre|immer
46|spesso|oft
47|a volte|manchmal
48|mai|nie
49|il meteo|das Wetter
50|il sole|die Sonne
51|la pioggia|der Regen
52|la neve|der Schnee
53|il vento|der Wind
54|piove|Es regnet.
55|nevica|Es schneit.
56|caldo|warm
57|molto caldo|heiß
58|freddo|kalt
`,
  ],
  [
    '07',
    '07 Tempo libero',
    `
1|il tempo libero|die Freizeit
2|l'hobby|das Hobby
3|lo sport|der Sport
4|giocare a calcio|Fußball spielen
5|suonare la chitarra|Gitarre spielen
6|il pianoforte|das Klavier
7|nuotare|schwimmen
8|fare jogging|joggen
9|andare in bicicletta|Rad fahren
10|fare escursioni|wandern
11|ballare|tanzen
12|cantare|singen
13|leggere|lesen
14|ascoltare musica|Musik hören
15|guardare la TV|fernsehen
16|fotografare|fotografieren
17|viaggiare|reisen
18|incontrare|treffen
19|invitare|einladen
20|la festa|die Party
21|il film|der Film
22|il cinema|das Kino
23|il teatro|das Theater
24|il concerto|das Konzert
25|il museo|das Museum
26|il libro|das Buch
27|il gioco|das Spiel
28|il biglietto d'ingresso|die Eintrittskarte
29|le vacanze|der Urlaub
30|le vacanze scolastiche|die Ferien
31|divertente|lustig
32|noioso|langweilig
33|interessante|interessant
`,
  ],
  [
    '08',
    '08 Lavoro e scuola',
    `
1|il lavoro|die Arbeit
2|la professione|der Beruf
3|lavorare|arbeiten
4|l'ufficio|das Büro
5|la ditta|die Firma
6|il collega|der Kollege
7|la collega|die Kollegin
8|il capo|der Chef
9|l'insegnante (uomo)|der Lehrer
10|l'insegnante (donna)|die Lehrerin
11|il medico|der Arzt
12|il medico (donna)|die Ärztin
13|l'infermiere|der Krankenpfleger
14|l'ingegnere|der Ingenieur
15|il cuoco|der Koch
16|il cameriere|der Kellner
17|il commesso|der Verkäufer
18|il poliziotto|der Polizist
19|lo studente universitario|der Student
20|la studentessa universitaria|die Studentin
21|l'alunno|der Schüler
22|la scuola|die Schule
23|l'università|die Universität
24|il corso|der Kurs
25|la lezione|der Unterricht
26|studiare (all'università)|studieren
27|imparare|lernen
28|l'esame|die Prüfung
29|il computer|der Computer
30|il cellulare|das Handy
31|l'e-mail|die E-Mail
32|l'appuntamento|der Termin
33|la pausa|die Pause
34|lo stipendio|das Gehalt
35|disoccupato|arbeitslos
`,
  ],
  [
    '09',
    '09 Città e trasporti',
    `
1|la strada|die Straße
2|la piazza|der Platz
3|la stazione|der Bahnhof
4|la fermata|die Haltestelle
5|l'aeroporto|der Flughafen
6|la banca|die Bank
7|la posta|die Post
8|il supermercato|der Supermarkt
9|il negozio|das Geschäft
10|la farmacia|die Apotheke
11|l'ospedale|das Krankenhaus
12|la chiesa|die Kirche
13|il parco|der Park
14|l'albergo|das Hotel
15|il ponte|die Brücke
16|il semaforo|die Ampel
17|l'incrocio|die Kreuzung
18|la macchina|das Auto
19|l'autobus|der Bus
20|il treno|der Zug
21|la metropolitana|die U-Bahn
22|il tram|die Straßenbahn
23|la bicicletta|das Fahrrad
24|l'aereo|das Flugzeug
25|il taxi|das Taxi
26|il biglietto|die Fahrkarte
27|il binario|das Gleis
28|partire|abfahren
29|arrivare|ankommen
30|salire|einsteigen
31|scendere|aussteigen
32|cambiare treno|umsteigen
33|dritto|geradeaus
34|a sinistra|links
35|a destra|rechts
36|vicino|nah
37|lontano|weit
38|qui|hier
39|lì|dort
`,
  ],
  [
    '10',
    '10 Acquisti, abbigliamento e colori',
    `
1|comprare|kaufen
2|vendere|verkaufen
3|costare|kosten
4|il prezzo|der Preis
5|i soldi|das Geld
6|caro|teuer
7|economico|billig
8|la carta di credito|die Kreditkarte
9|in contanti|bar
10|la borsa|die Tasche
11|l'abbigliamento|die Kleidung
12|il vestito|das Kleid
13|la gonna|der Rock
14|i pantaloni|die Hose
15|la camicia|das Hemd
16|la camicetta|die Bluse
17|la maglietta|das T-Shirt
18|il maglione|der Pullover
19|la giacca|die Jacke
20|il cappotto|der Mantel
21|la scarpa|der Schuh
22|il cappello|der Hut
23|la sciarpa|der Schal
24|la taglia|die Größe
25|provare|anprobieren
26|indossare|tragen
27|andare bene|passen
28|rosso|rot
29|blu|blau
30|verde|grün
31|giallo|gelb
32|nero|schwarz
33|bianco|weiß
34|grigio|grau
35|marrone|braun
36|arancione|orange
37|colorato|bunt
`,
  ],
  [
    '11',
    '11 Corpo e salute',
    `
1|il corpo|der Körper
2|la testa|der Kopf
3|i capelli|die Haare
4|l'occhio|das Auge
5|l'orecchio|das Ohr
6|il naso|die Nase
7|la bocca|der Mund
8|il dente|der Zahn
9|il collo|der Hals
10|la schiena|der Rücken
11|la pancia|der Bauch
12|il braccio|der Arm
13|la mano|die Hand
14|il dito|der Finger
15|la gamba|das Bein
16|il piede|der Fuß
17|il ginocchio|das Knie
18|malato|krank
19|sano|gesund
20|stanco|müde
21|il dolore|der Schmerz
22|il mal di testa|die Kopfschmerzen
23|la febbre|das Fieber
24|il raffreddore|die Erkältung
25|la tosse|der Husten
26|la medicina|das Medikament
27|la compressa|die Tablette
28|la ricetta medica|das Rezept
29|lo studio medico|die Praxis
30|fare male|wehtun
31|ho mal di testa|Ich habe Kopfschmerzen.
32|buona guarigione!|Gute Besserung!
`,
  ],
  [
    '12',
    '12 Verbi frequenti',
    `
1|essere|sein
2|avere|haben
3|diventare|werden
4|fare|machen
5|andare (a piedi)|gehen
6|andare (con un mezzo)|fahren
7|venire|kommen
8|vedere|sehen
9|sentire|hören
10|dire|sagen
11|chiedere|fragen
12|rispondere|antworten
13|sapere|wissen
14|conoscere|kennen
15|potere|können
16|dovere|müssen
17|volere|wollen
18|dare|geben
19|prendere|nehmen
20|portare|bringen
21|aprire|öffnen
22|chiudere|schließen
23|cominciare|beginnen
24|aspettare|warten
25|cercare|suchen
26|trovare|finden
27|aiutare|helfen
28|dormire|schlafen
29|alzarsi|aufstehen
30|scrivere|schreiben
31|telefonare|telefonieren
32|chiamare|anrufen
33|pensare|denken
34|credere|glauben
35|piacere|gefallen
36|appartenere|gehören
37|amare|lieben
`,
  ],
  [
    '13',
    '13 Aggettivi e parole utili',
    `
1|bello|schön
2|brutto|hässlich
3|buono|gut
4|cattivo|schlecht
5|facile|einfach
6|difficile|schwierig
7|veloce|schnell
8|lento|langsam
9|lungo|lang
10|corto|kurz
11|felice|glücklich
12|triste|traurig
13|gentile|nett
14|libero|frei
15|occupato|besetzt
16|aperto|offen
17|chiuso|geschlossen
18|pieno|voll
19|vuoto|leer
20|giusto|richtig
21|sbagliato|falsch
22|importante|wichtig
23|possibile|möglich
24|pronto|fertig
25|molto|sehr
26|troppo|zu
27|un po'|ein bisschen
28|anche|auch
29|ancora|noch
30|già|schon
31|solo|nur
32|insieme|zusammen
33|forse|vielleicht
34|naturalmente|natürlich
35|di nuovo|wieder
36|qualcosa|etwas
37|niente|nichts
38|tutto|alles
39|qualcuno|jemand
40|nessuno|niemand
`,
  ],
  [
    '14',
    '14 Animali',
    `
1|l'animale|das Tier
2|l'animale domestico|das Haustier
3|il cane|der Hund
4|il gatto|die Katze
5|il coniglio|das Kaninchen
6|il criceto|der Hamster
7|il topo|die Maus
8|l'uccello|der Vogel
9|il pappagallo|der Papagei
10|la tartaruga|die Schildkröte
11|il cavallo|das Pferd
12|la mucca|die Kuh
13|il maiale|das Schwein
14|la pecora|das Schaf
15|l'asino|der Esel
16|la gallina|das Huhn
17|l'anatra|die Ente
18|l'oca|die Gans
19|la volpe|der Fuchs
20|il lupo|der Wolf
21|l'orso|der Bär
22|la lepre|der Hase
23|il leone|der Löwe
24|la tigre|der Tiger
25|l'elefante|der Elefant
26|la scimmia|der Affe
27|la giraffa|die Giraffe
28|il serpente|die Schlange
29|la rana|der Frosch
30|il delfino|der Delfin
31|la balena|der Wal
32|l'ape|die Biene
33|la mosca|die Fliege
34|la zanzara|die Mücke
35|la farfalla|der Schmetterling
36|il ragno|die Spinne
37|la formica|die Ameise
38|lo zoo|der Zoo
`,
  ],
]);
