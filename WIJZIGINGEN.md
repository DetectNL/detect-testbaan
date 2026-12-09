# Detect Testbaan (v2)

Voortgebouwd op de eerdere XP Simulator; dat origineel is niet aangeraakt.

## Wat is nieuw
- **Bewegingsdetector in de tijd** (`app/src/physics/motion.mjs`): het natuurkundige model wordt elke 4 ms uitgerekend terwijl de spoel beweegt en gaat door een bewegingsfilter (high-pass voor reactiviteit, low-pass tegen ruis). Het gevolg:
  - spoel stilhouden geeft geen signaal (behalve met Pinpoint, die zich bij het indrukken opnieuw afstemt);
  - lage reactiviteit reikt dieper, hoge reactiviteit scheidt munt en spijker beter;
  - zwakke/diepe signalen geven wisselende ID's door echte ruis, niet door een willekeurige getal-generator;
  - niet gebalanceerde, gemineraliseerde grond kraakt tijdens het zwaaien en wordt stil na een bodembalans;
  - ijzer naast een munt kan de ID omhoog trekken, het bekende "hoog vals" gedrag van ijzer.
- **Geluidsmotor** (`app/src/client/xp-audio.js`, AudioWorklet, zonder opnames): PWM (pulsbreedte volgt de signaalsterkte), Square en Low Square (DEUS II V4.1), threshold-brom die wegvalt bij ijzer, ijzervolume, audiorespons, volume. Zonder anti-aliasing-ruis dankzij PolyBLEP.
- **Zelf zwaaien**: muis over het veld, slepen met de vinger, of pijltjes. Automatisch zwaaien beweegt nu als een echte zwaai (vertragen aan de uiteinden, iets optillen) met een snelheid in m/s.
- **Scherm**: grote ID die het gewogen gemiddelde over het signaal toont en daarna 4 s vasthoudt, signaalbalk, live spoelsnelheid.
- DEUS II: ijzervolume 0–10, threshold 0–20, audiotype Low Square.
- Download voor de game-engine: `dist/downloads/xp-detector-motion.mjs`.

## Aannames (te vervangen door metingen)
- Tijdconstanten van reactiviteit (0,13 s bij 0 → ca. 0,03 s bij max).
- Threshold-toon 220 Hz.
- B.Caps en Silencer: de werking volgt de handleiding, de drempels zijn eigen keuzes.
- Interval van de morphing-tweede stem (kwint).
- Hoe sterk ijzer naast een munt de ID verschuift.

## Uit de handleidingen (ICON, ORX)
- Full Tones: TID 30 = 350 Hz, TID 95 = 900 Hz (lineair daartussen).
- Pitch: ijzertoon gaat omlaag naarmate het voorwerp dichterbij komt (120–200 Hz); goede doelen tot 1000 Hz.
- ORX coin-programma's: ijzer 120–200 Hz, 2e toon 500 Hz, 3e toon 725 Hz; ijzertoon aan/uit.
- ICON/ICON X audiotype 1–6: PWM/Square, standaard/versterkte audiorespons, morphing bij 3 en 6.

## Uit de DEUS II-handleiding (fabriekstabel p. 46)
- Per programma overgenomen: ijzervolume 7, silencer, B.Caps (Park 2), threshold 0, pitchtoon 362 Hz (Fast, Relic) en 391 Hz (Gold Field, Pitch 2).
- Pitch begint op de threshold-/pitchtoon (instelbaar 150–603 Hz) en loopt tot 993 Hz; threshold valt weg bij afgewezen doelen.
- B.Caps 0–5: voorwerpen waarvan de ID per frequentie sterk verschilt (roestige kroonkurken) worden als ijzer gemeld. Getest: kroonkurk in Park klinkt met B.Caps 0 op 518 Hz en met B.Caps 2 op de ijzertoon 100 Hz.
- Silencer −3 tot 7: na een ijzersignaal worden goede tonen even onderdrukt (filtert ijzerpieken, kan een munt naast ijzer maskeren).
- Nog niet gebouwd: IAR-discriminatie (Gold Field/Relic), Multi-Process (stereo, Dual Axis 248 Hz), Audio Filter, Offset FT, Ground/Iron Break.

## Uit de DEUS (V6)-handleiding
- Tonen 202/518/644/725/800 Hz met tone breaks 76/84/92; programma Deep heeft 710 Hz als tweede toon.
- Pitch begint op 362 Hz (instelbaar 150–603) tot 993 Hz; silencer per programma (−1 tot 4); audiorespons 0–7; ijzervolume 0–5.

## Uit de ICON/ICON X- en ORX-fabriekstabellen
- Alle ICON/ICON X-programma's (gevoeligheid 24, discri, notch, ijzervolume 8, audiotype, reactiviteit) kwamen al overeen.
- ORX Gold en Fine Gold: bodemwaarde 87 (was 90).

## Huisstijl en publicatie
- Naam: Detect Testbaan. Officieel Detect-logo en beeldmerk (src/brand), productfoto's van de XP-bedieningen met live ID op het display.
- Netlify (`netlify.toml`), insluiten op detect.nl met `?embed=1` of een basispad (`BASE=/testbaan`), zie EMBED.md.

## Testen
`node test/motion.test.mjs` (13 rekentests). Bouwen: `node build.mjs`.
De site moet via een webserver geopend worden (niet door dubbelklikken), omdat het geluid een AudioWorklet gebruikt.
