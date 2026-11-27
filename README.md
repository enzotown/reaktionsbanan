# Reaktionsbanan

En skogsstig i kvällsljus. Lyktan tänds och slocknar, och barnet trycker så fort den lyser.
Ju snabbare svar, desto fler stjärnor — och Kotten följer med längs stigen mot kojan i gläntan.

Live: https://reaktionsbanan.shipholm.dev/

## Mekaniken

- **En sak att träna: reaktionstid.** Lyktan tänds efter en slumpad väntan (0,7–2,8 s) och lyser
  en stund (2,3 s → 1,5 s när barnet blir varm i kläderna). Tryck var som helst på skärmen.
- **Ringen runt lyktan visar hur länge ljuset räcker.** Den krymper medan tiden går och skiftar
  från mint till orange — barnet behöver inte kunna läsa en siffra för att förstå läget.
- **Tidig tryckning är tillåten och kostar inget.** Kotten vinkar av, lyktan vickar och en röst
  säger "Vänta på ljuset!" — samma runda fortsätter.
- **Missad lykta tänder igen.** Inget släcks för gott, inga minuspoäng, ingen "game over".
- **Rundan:** sex lyktor → festskärm med sex stjärnor och Kotten hemma vid kojan. Snabbaste svar
  sparas i `localStorage` (`reaktionsbanan-snabbast`), antalet klarade banor i
  `reaktionsbanan-klarade`.
- **Två lärandemål samtidigt:** snabb reaktion på en signal (öga–hand) och att *vänta* på signalen
  i stället för att trycka på måfå (impulskontroll — samma sak som "go/no-go").

## Filer

- `index.html` – canvas, manifest, Lgr22-märke.
- `app.js` – allt: layout (porträtt/landskap), lyktan, stigen, Kotten, ljud (WebAudio), röst
  (inspelade mp3-filer, Shipholm TTS), animationer, testkrok `window.__rb`.
- `kotten.js` – maskoten, kopierad från `verktyg/kotten/`.
- `sw.js` – cache-first, `kotten-reaktionsbanan-v1`.
- `larare.html` – målgrupp, vad som tränas, Lgr22-koppling.

## Testkrok

`__rb.state()` läser läget (fas, antal tända lyktor, senaste svarstid), `__rb.start()` startar,
`__rb.tap()` trycker, `__rb.light()` tänder lyktan direkt, `__rb.soon(ms)` kortar väntan,
`__rb.force(fas)` sätter fasen och `__rb.clear()` nollställer sparningen.
`__rb.state().errs` ska vara 0 efter en genomspelning.

## Testad

Genomspelad med riktiga pekare i 1194×834, 834×1194, 1024×768 och 768×1024: sex lyktor, tidiga
tryck, missad lykta, hem-knappen och festskärmen. Inga JS-fel.
