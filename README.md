# Etanaralli

Versio **1.2.0** näkyy pelin yläpalkissa. iPadin kaksoisnapautuszoomausta estetään CSS:n lisäksi kosketustapahtumien varmistuksella. Nipistyszoomaus säilyy. Fyysisen iPadin Safari-versio voi vaikuttaa eleisiin, joten laitteen testi on edelleen tarpeen.

Noppien 0,65 sekunnin heittoanimaatio on aina päällä, jotta jokainen heitto on helppo havaita. Aiempi animaatiokytkin ja sen tallennettu asetus eivät enää vaikuta heittoihin.

Suomenkielinen, samalla laitteella pelattava noppakilpailu Reiner Knizian Escar-GO!:n peruspelin pohjalta. Itsenäinen, epävirallinen toteutus ja oma SVG-kuvitus. Ei käytä julkaisijan kuvitusta, logoja tai muita pelistä kopioituja aineistoja.

## Käynnistä tietokoneella

Tarvitset Node.js 22:n tai uudemman. Ulkoisia ajonaikaisia riippuvuuksia ei ole.

```sh
npm start
```

Avaa selaimessa http://localhost:4173. Palvelin kuuntelee porttia 4173. Sulje se painamalla Ctrl+C. Vaihtoehtoisesti julkaise tiedostot millä tahansa staattisella HTTP-palvelimella. Pelkkä index.html:n avaaminen tiedostona ei riitä JavaScript-moduuleille ja PWA:lle.

## iPad ja GitHub Pages

1. Lisää tämän hakemiston tiedostot GitHub-repositorioon.
2. Valitse repositorion **Settings → Pages → Deploy from a branch**.
3. Valitse julkaisuhaarasi ja **/(root)**. Rakennusvaihetta ei tarvita.
4. Avaa GitHub Pagesin antama HTTPS-osoite iPadin Safarissa.
5. Halutessasi valitse Safarin jakovalikosta **Lisää Koti-valikkoon**.

Suhteelliset polut toimivat myös projektihakemistossa, esimerkiksi `https://käyttäjä.github.io/etanaralli/`. Kaikki resurssit ovat paikallisia; ulkoisia fontteja, CDN-kirjastoja tai verkkopalveluja ei tarvita. Verkkoyhteyttä tarvitaan ensimmäiseen lataukseen. Service worker välimuistittaa pelin offline-käyttöä varten. PWA ja offline-asennus edellyttävät HTTPS:ää (tai tietokoneella localhostia).

Paikallista esikatselua voi käyttää iPadilla saman lähiverkon kautta tietokoneen lähiverkko-osoitteella, esimerkiksi `http://TIETOKONEEN-IP:4173`. Tämä riippuu palomuurin asetuksista, eikä tavallinen HTTP-lähiverkko-osoite tue PWA-asennuksen kaikkia ominaisuuksia. GitHub Pages on suositeltu iPad-julkaisupaikka.

## Ensimmäisen version ominaisuudet

- 2–6 pelaajaa, kuka tahansa ihmisenä tai tekoälynä.
- Tekoälylle varovainen, tasapainoinen ja uhkarohkea riskiprofiili. Se huomioi yhdistelmän, vapaat portaat, kilpailutilanteen, pudotusmahdollisuudet ja mansikat. Ei käytä salaisia tietoja tai muutettuja noppia.
- 20 ruudun perusrata ja tikapuut 0–5.
- Kaksinpeli kahdella noppaparilla ja yhdellä etanalla per pelaaja.
- Kaksi erilaista kertakäyttöistä mansikkaa: X:t nolliksi ja viimeisen heiton mitätöivä uusinta.
- Pelin automaattinen tallennus samaan selaimeen jokaisen toiminnon jälkeen.
- Offline-PWA, kuvakkeet ja iPadille sekä PC:lle mukautuva näkymä.
- iPadin vaaka-asennossa koko pelipöytä mahtuu näkyvään selainikkunaan: ei vieritystä. Rata ja tikapuut rinnakkain, vuorotoiminnot radan alla ja kaikki pelaajat yhdellä rivillä. Näkymä mukautuu Safarin työkalurivien viemään tilaan. Ohjeet ja asetukset avataan erilliseen ikkunaan, jossa pitkä sisältö voi vierittyä.
- Peliohjeet, tapahtumaloki, tekoälyjen tauotus ja vähennetyn liikkeen tuki.

Peli tallentaa tiedot vain selaimen localStorageen. Tallennus ei siirry laitteesta tai selaimesta toiseen. Yksityinen selaustila tai selaintietojen tyhjennys voi poistaa sen. Peliohjeiden, tapahtumien ja uuden pelin asetusten avaaminen pysäyttää tekoälyjen etenemisen. Taustalle siirretty välilehti ei pelaa tekoälyvuoroja.

## Sääntölähteet ja rajaus

- [Julkaisijan Escar-GO! Rulebook v8](https://drive.google.com/file/d/1SLYSQdaYfaPqI3ATDzT3OeApRwXYtUQq/view), kampanjan sääntöversio; peruspeli s. 3–8, kaksinpeli s. 11.
- [Julkaisijan kampanja](https://www.kickstarter.com/projects/bitewinggamesnick/downtown-0#h:How-to-Play-Escar-GO).
- [Alkuperäisen Exxtra-version sääntökäännös](https://cdn.1j1ju.com/medias/f5/36/68-exxtra-rulebook.pdf).

Noppa A: 1, 2, 3, 5, 6, X. Noppa B: 1, 2, 3, 4, 7, X. Molemmat heitetään aina yhdessä. Maaliviiva on ruudun 20 jälkeen: voittoon tarvitaan vähintään 21 askelta lähtöruudusta.

Uusintamansikka käsitellään sääntökirjan sanamuodon ”ignore that result and reroll it” mukaisesti korvaavana heittona: mitätöityä heittoa ei lasketa uutena heittokertana. Jos ensimmäinen heitto korvataan, X on korvaavassakin heitossa 0. Viimeisen heiton tuplaliike peruutetaan uusintamansikkaa käytettäessä (s. 10:n esimerkki vahvistaa mahdollisuuden välttää tuplaliike). Voittoon johtava liike päättää pelin välittömästi.

30 ruudun erikoisrata, 0–6-tikapuut ja Aslimetric-lisäosa eivät sisälly ensimmäiseen versioon. Myöskään viimeisen sijan perääntymissuojaa ei ole: v8-sääntökirja ei sisällä sitä. Verkkomoninpeliä ei ole.

## Rakenne

### Tekoälyn päätökset versiosta 1.2.0 alkaen

Tekoäly säästää mansikat, kun kärki ei vielä ole ruudussa 7. Myös tasaisessa keskivaiheessa (kaikki enintään neljän ruudun sisällä toisistaan ja kärki ennen ruutua 17) se hyväksyy epäonnistumisen. Muulloin se vertaa mansikan tuomaa arvioitua hyötyä resurssin säästämiseen; loppukirissä käyttökynnys laskee.

Jatkoheiton arvio käy läpi kaikki 36 yhtä todennäköistä noppatulosta, epäonnistumisrangaistukset ja tuplien välittömän etenemisen. Porrasvalinta huomioi arvioidun säilymistodennäköisyyden, vastustajien poistettavat tulokset, maalin läheisyyden ja kaksinpelin parien täydentämisen. Maaliin riittävää suuremmasta etenemisestä ei anneta lisäarvoa. Kärkipelaajan välittömän voittomahdollisuuden estäminen saa erityisen painon. Riskiprofiili ja oma takamatka vaikuttavat jatkoheiton kynnykseen.

Arviot eivät ole täydellistä vastustajien pelin simulointia: vastustajien uusintaheitot ja valinnat arvioidaan heuristiikalla. Mansikoiden säästämisrajat ovat tietoisia, säädettäviä strategiapäätöksiä.

- `engine.mjs`: käyttöliittymästä riippumaton pelitila, säännöt, sallitut siirrot ja tekoäly.
- `app.mjs`: näkymä, pelaaja-asetukset, vuorojen ajoitus ja paikallinen tallennus.
- `art.mjs`: itse piirretyt SVG-etanat, mansikat ja puutarha.
- `style.css`: responsiivinen ulkoasu ja animaatiot.
- `manifest.webmanifest`, `sw.js`, `assets/`: PWA ja offline-resurssit.

## Testit

```sh
npm test
```

Sääntötestit tarkistavat ensimmäisen heiton X:t, epäonnistumiset, tuplien kertymisen, mansikat, usean vastustajan pudottamisen, viivästetyn etenemisen, kaksinpelin, välittömän voiton ja tilan eheyden 75 siemenluvulla toistettavassa tekoälypelissä.

Selaintestit käyttävät tämän koneen Playwrightia hakemistosta `C:/Users/jouko/Documents/codex-tools/node_modules`. Käynnistä ensin esikatselupalvelin ja aja:

```sh
npm run test:browser
```

Testit tarkistavat Chromiumissa pelaamisen, kuuden pelaajan asettelun useilla näyttökoilla, tallennuksesta jatkamisen ja offline-latauksen. WebKitissä testataan iPad-kokoinen kosketusvuoro, jos WebKit-selain on asennettu. Kuvakaappaukset tallentuvat gitistä pois jätettyyn `test-results/`-hakemistoon.

Todellisen iPadin Safari-asennusta Koti-valikkoon ei ole vielä testattu fyysisellä laitteella. WebKit-emulointi ei korvaa sitä kokonaan.
