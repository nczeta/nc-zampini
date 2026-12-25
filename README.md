# Niccolò Zampini · Portfolio

[nc-zampini.vercel.app](https://nc-zampini.vercel.app)

Tre pagine statiche, con Vite, TypeScript, CSS, SVG, WebGL 2 e Canvas 2D. La build non richiede un backend. Nessun CDN, analytics o richiesta di rete per font e icone.

## Avvio

Con Node 24 e npm, nella cartella che contiene package.json, eseguire

```sh
npm ci
npm run dev
```

Su Windows si può usare `npm.cmd` al posto di `npm`.

- [About Me](http://127.0.0.1:5173/) mostra subito nome, descrizione e navigazione.
- [Projects](http://127.0.0.1:5173/projects) parte dalla pioggia. Scorrere o usare Tab per raggiungere ogni progetto.
- [Contact](http://127.0.0.1:5173/contact) rende l’intero simbolo e la sua etichetta un solo link.

`npm run build` genera `dist/`. Per provarla usare `npm run preview`. Per ospitarla è sufficiente un server statico con radice in dist e supporto agli index.html delle sottocartelle. Vercel pubblica la build del ramo `main` di [nczeta/nc-zampini](https://github.com/nczeta/nc-zampini).

## Modifiche

| File | Controlla |
| --- | --- |
| [src/content.ts](src/content.ts) | Tutti i testi visibili, le destinazioni, le etichette e l’ordine dei progetti |
| [src/layout.ts](src/layout.ts), [vite.config.ts](vite.config.ts) | HTML semantico generato in sviluppo e build, pagine e alternative statiche |
| [src/style.css](src/style.css), [src/projects/projects.css](src/projects/projects.css) | Palette, tipografia, misure e breakpoint |
| [src/intro.ts](src/intro.ts) | Animazione NZ disattivata ed esclusa dalla build insieme al relativo CSS |
| [src/projects/shapes.ts](src/projects/shapes.ts), [targets.ts](src/projects/targets.ts) | Profili, proiezione della sfera, illuminazione, pioggia e campionamento delle quattro forme |
| [field.ts](src/projects/field.ts), [math.ts](src/projects/math.ts), [scroll.ts](src/projects/scroll.ts) | Identità dei glifi, traiettorie, durata delle soste, impaginazione e sincronizzazione dello scroll |
| [src/contact/halftone.ts](src/contact/halftone.ts) | Retino, pulsazione e risposta locale alla distanza del puntatore |
| [lando.css](src/hover/lando.css), [matrix.ts](src/hover/matrix.ts), [curtain.css](src/hover/curtain.css) | Tre effetti indipendenti, rispettivamente 400 ms più 30 ms per lettera, 530 ms e 530 ms |

## Scelte di questa versione

Doto a punti tondi per il nome in apertura, Syne per link, titoli dei progetti e frase di chiusura, Cutive Mono per descrizioni e footer. I quattro font sono locali e includono Geist Mono 500 per il solo disegno dei caratteri ASCII. About Me e Contact condividono il fondo #121212 e il testo #FAFAFA. Il footer usa #1B1B1B e Projects #090909. Ogni link conserva il focus visibile da tastiera.

La scena usa un solo canvas visibile e un insieme persistente di 3.900 elementi. La superficie dello schermo determina quanti sono attivi, da 540 a 3.900. Durante una sequenza a viewport costante il numero e i glifi non cambiano. Alla partenza dello scroll si fissano le posizioni correnti delle colonne. Un partizionamento spaziale ricorsivo abbina regioni corrispondenti delle nuvole di punti. I caratteri si staccano in tempi sfalsati, percorrono un’onda e si ricompongono. Quelli eccedenti restano a bassa luminosità. Un atlante in memoria contiene solo i singoli glifi. Le maschere di campionamento non vengono mostrate.

[Playhead](src/projects/math.ts) separa il progresso nativo dalla posizione visualizzata. Uno smorzamento critico calcolato sul tempo tra i frame filtra gli impulsi della rotella e gestisce i cambi di direzione. La tastiera porta direttamente al link selezionato. Le coordinate dei punti di arrivo seguono i pixel fisici, quelle in transito sono frazionarie. [Sprites](src/projects/sprites.ts) invia i caratteri al canvas con una sola chiamata WebGL 2 per aggiornamento, oppure usa lo stesso atlante in Canvas 2D. Durante le pause di lettura non ridisegna forme identiche.

La prima figura è a sinistra. Si alternano i lati su desktop, con composizione verticale sui formati stretti. Lo scroll nativo governa cinque intervalli di circa un’altezza di schermo. Ogni figura rimane ferma per il 41% di un intervallo. All’inizio e alla fine la pioggia prosegue a tutto schermo anche senza scroll. La frase finale resta in primo piano e solo le lettere proiettano un’ombra. La posizione corrente dei caratteri viene conservata all’uscita da entrambe le scene. Tab porta in vista il progetto del link selezionato. Con movimento ridotto, senza JavaScript, in assenza del canvas o con altezza insufficiente si passa all’elenco completo con figure statiche.

I contatti campionano le sagome con quattro test per cella. Un solo ciclo aggiorna i tre retini. Le distanze governano la spinta e il rientro è smorzato. Il focus applica uno stimolo nella parte alta a sinistra. Il tocco attiva direttamente il link. Sul mouse il rullo inverte il movimento all’uscita, Matrix riparte al nuovo ingresso e risolve sempre il testo originale. La tenda completa il passaggio anche se il puntatore esce, poi torna disponibile. La preferenza di movimento ridotto mantiene il feedback statico.

## Progetti e attribuzioni

- [Red Odyssey](https://github.com/nczeta/red-odyssey) è un progetto per il NASA Space Apps Challenge 2026. La superficie del pianeta e il grafico di [Study Prevision](https://github.com/nczeta/ML-study-prevision) sono rappresentazioni illustrative.
- Il movimento verticale delle lettere riprende il precedente portfolio di Niccolò Zampini. La versione attuale supporta il focus da tastiera.
- La m è il tracciato in primo piano di [brand-mark.svg](https://github.com/ie74/messe-openday/blob/main/brand-mark.svg) nella copia locale di OpenDay Messedaglia, progetto originale di ie74. La Raido riprende le coordinate dei quattro tratti del loader di [RUNE](https://github.com/nczeta/rune), frontend/index.html. Spessore di campionamento portato da 5 a 9 unità per la leggibilità.
- Font da Fontsource con licenze SIL OFL 1.1. Sagome di Bootstrap Icons con licenza MIT. I testi delle licenze e quella di OpenDay sono in [public/licenses](public/licenses). Conservare attribuzioni e licenze in caso di distribuzione.
- Il codice originale del portfolio mantiene la [licenza MIT](LICENSE). Le risorse di terze parti mantengono le rispettive licenze.

## Verifiche

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run qa
npm run profile
```

Il profiler richiede il server di sviluppo. Esegue tre sequenze ripetibili in Chrome a 1440 × 900. Le colonne msP95 e gapP95 rappresentano rispettivamente il 95° percentile del tempo JavaScript di aggiornamento del campo e dell’intervallo fra tali aggiornamenti in millisecondi. Non misurano il tempo GPU. maxStepPx indica il più grande avanzamento del progresso interpolato in pixel equivalenti di scroll.

Il test browser richiede Chrome installato e il server sulla porta 5173. La variabile BASE_URL può puntare alla preview della build. Le catture vanno in qa/. I test intercettano il click prima dell’uscita verso servizi esterni e confrontano l’URL. Non inviano email.
