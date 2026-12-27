# zonata-test

De acceptatieomgeving van Zonata: https://test.zonata.nl. Wat hier is goedgekeurd, gaat naar https://zonata.nl (`theden1974/zonata-site`).

Hier staat het voorstel voor de pagina van zonata.nl (Merkatelier M0.74, met de vorm in `vorm.css`; de oefeningen hersteld op 27-12, M0.77; Zinnen kiest uit 500 vooraf gecontroleerde zinnen, M0.78), om te bekijken op echte toestellen.
De pagina is niet vindbaar voor zoekmachines (`noindex`, `robots.txt`). "Probeer een training" gaat naar het blok "Zo voelt trainen": rekenen en taal om zelf te doen. Onderaan staat dat de app binnenkort in de winkels komt.

- `index.html`: de pagina, met daarin de oefeningen voor rekenen en taal (eigen code uit de app)
- `sleutel.js`: het bos in de opening (eigen code)
- `zon.js`: welk moment van de dag het bos toont, uit datum en tijdzone; er wordt niets gevraagd of verstuurd (eigen code)
- `bos.js`: de wereld van eerder, als er geen WebGL2 is (eigen code)
- `taal/nl.js`, `taal/en.js`: de teksten per taal (de studiespagina is er nog alleen in het Nederlands)
- `img/wereld-*.webp`: geschilderde beelden uit de tuin van de app (eigen beelden); `wereld-delen.webp` zijn de losse delen van de hybride bomen en bloemen, `wereld-vlinders.webp` de vlindervleugels
- `lib/three.min.js`: three.js, MIT-licentie (`lib/LICENSE-three.txt`)
- `merk/`: het logo uit de brand kit (woordmerk als SVG, de bloesem, app-icoon, `tokens.css`) en IBM Plex Mono voor de voetnoot, SIL Open Font License (`merk/fonts/LICENSE-ibm-plex-mono.txt`)
- `fonts/geist.woff2`: Geist, SIL Open Font License (`fonts/LICENSE-geist.txt`). Alleen voor de test; het lettertype van de site is nog niet gekozen.

De bron staat in de deelmap, onder `10-marketing/website/test/`.
