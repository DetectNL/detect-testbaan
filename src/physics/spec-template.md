# Natuurkundig metaaldetectormodel – specificatie voor game engines

**Versie {{VERSION}}** · gegenereerd door de Detect XP Simulator · {{DATE}}

Dit bestand beschrijft het model waarmee de Detect XP Simulator berekent wat een metaaldetector hoort en toont. Het is bedoeld om aan een (AI-)ontwikkelaar van een game engine te geven, bijvoorbeeld voor een app voor een zoekdag met metaaldetectors, zodat die app hetzelfde gedrag krijgt. Het bestand is compleet: uitleg, formules, alle data (JSON) en een werkende referentie-implementatie (JavaScript zonder afhankelijkheden).

> **Opdracht voor de AI van de game engine:** implementeer het model hieronder in de taal van de engine (C#, GDScript, C++, …). Houd de functies `targetVector`, `coupling`, `useful`, `idFromVector`, `groundVector`, `evaluate`, `maxDepth` en `calibrate` één-op-één aan. Lees de data uit het JSON-blok. Roep `evaluate` elk frame aan met de positie van de zoekschijf. Controleer je port met de testwaarden onderaan: die moeten binnen ±1 ID-punt en ±0,5 cm gelijk zijn.

---

## 1. Het model in het kort

| Begrip | Wat het model doet |
|---|---|
| Voorwerp | Een geleidende lus met tijdconstante **τ** (µs). IJzerhoudende voorwerpen hebben ook een magnetisch deel (**ferro**). |
| Signaal per frequentie | Wervelstroomrespons: `X = (ωτ)²/(1+(ωτ)²)`, `R = ωτ/(1+(ωτ)²)` met `ω = 2π·f`. IJzer: `X -= ferro`. Alles maal sterkte **k**. |
| Fase → target-ID | Fase `φ = atan2(X, R)`. X ≤ 0 → ijzer (ID 0–9). Anders ID 10–99 op een log-schaal van `tan φ`, genormaliseerd naar 14 kHz. |
| Meerdere voorwerpen | Vectoren worden **opgeteld**. IJzer naast een munt trekt het ID omlaag (maskering) zonder aparte regel. |
| Afstand | Koppeling `(a²/(a²+(1,8·x)²+z²))^p`, a = straal zoekschijf, x = zijwaarts (zijwaarts valt het veld sneller af), z = diepte + schijfhoogte, `p = 3·(1+0,15·reactiviteit)`. |
| Bodem | Magnetische mineralen (bijna puur reactief) + zout water (kleine τ). Bodembalans heft alles langs één faselijn op. |
| Bruikbaar signaal | Afstand van de vector tot de balanslijn: `|v|·|sin(φ − φ_balans)|`. IJzer ligt dicht bij die lijn en verliest signaal. |
| Detectie | Hoorbaar als `signaal > drempel + 0,5·ruis`. Ruis = elektronica + storing (EMI) + restbodem. Gevoeligheid = versterking van beide. |
| Kalibratie | Elk voorwerp heeft één gemeten getal: **refDepth**, de maximale diepte met de referentie-opstelling. Daaruit volgt **k**. |

### Wat het model realistisch nadoet
- Kleine, slecht geleidende voorwerpen (goudklompje, folie) worden dieper gevonden op hoge frequenties; grote, goed geleidende (zilveren munt, hoefijzer) op lage.
- Het target-ID van één schoon voorwerp blijft gelijk over frequenties; mengsels, ijzer en ruis laten het verspringen.
- Een spijker naast een munt verlaagt het ID en kan de munt maskeren; hogere reactiviteit scheidt beter maar kost wat diepte.
- Verkeerde bodembalans geeft ruis en valse signalen; op een nat zoutstrand moet de balans omlaag (≈ 25–35), strandprogramma's onderdrukken zout.
- Een hogere zoekschijf boven de grond: minder bodemruis, minder diepte.

### Wat het model niet doet (bewuste vereenvoudigingen)
- Geen exacte DD-veldvorm (zijwaarts alleen een vaste factor 1,8 steiler); geen oriëntatie van voorwerpen (plat/op de kant).
- De firmware-algoritmes van XP zijn niet openbaar; schalen en ID-grenzen zijn benaderingen die met metingen worden bijgesteld.
- Snelheid/herstel van het zwaaien wordt in de simulator met een eenvoudige straf benaderd, niet in dit model.

---

## 2. Formules

```
ω        = 2π · f[kHz] · 1000
x        = ω · τ[µs] · 1e-6
X_eddy   = x² / (1 + x²)          R_eddy = x / (1 + x²)
vector   = { X: k·(X_eddy − ferro),  R: k·R_eddy }
koppeling= (a² / (a² + (1,8·dx)² + (diepte + hoogte)²)) ^ (3 · (1 + 0,15 · reactNorm))
φ_balans = radians(−90 + (99 − balanswaarde) · 1,25)      // balans 0..99, ≈88 normale grond
nuttig   = |v| · |sin(atan2(v.X, v.R) − φ_balans)|
versterking G = 10^(1,3 · (gevoeligheid_genormaliseerd − 1))
signaal  = G · nuttig(Σ voorwerpen: vector · koppeling)      // gemiddeld over de frequenties (FMF × 1,08)
ruis     = G · (0,002 + EMI + restbodem)
ID (ijzer, X ≤ 0) = round(9 · (φ + 90°) / 90°)               // 0..9
ID (anders)       = round(10 + 89 · clamp((log10(tanφ · 14/f) + 0,699) / 2,301, 0, 1))
k        = drempel / (nuttig_ref · koppeling(refDepth + 2 cm))  // kalibratie, drempel = 0,01
```

Referentie-opstelling voor **refDepth**: 14 kHz, ronde schijf van 28 cm (straal 14), 2 cm boven de grond, reactiviteit 40 % van het bereik, volle gevoeligheid, bodembalans 88 op schone grond.

---

## 3. Gebruik in een game (per frame)

```js
import * as P from './xp-detector-physics.mjs';

const detector = {
  freqs: [14], fmf: false,       // FMF: bijv. [4, 14] of [7, 24], fmf: true
  coilRadius: 14, height: 2,     // cm
  sensNorm: 0.95, reactNorm: 0.4,
  balance: 88, tracking: false, groundPro: false, saltReject: false,
  emi: 1, scanned: false,
};
const soil = P.SOILS.clean;
const buried = [ { type: 'silver-coin', x: 58, depth: 12 }, { type: 'nail', x: 72, depth: 8 } ];

function onFrame(coilX) {
  const r = P.evaluate(detector, soil, buried, coilX);
  const hoorbaar = r.id !== null && r.signal > r.threshold + 0.5 * r.noise;
  const sterkte  = Math.min(1, Math.max(0, (r.signal - r.threshold) / (r.threshold * 6)));
  // r.id = target-ID, sterkte = volume/toonhoogte, r.noise/r.threshold > 0.6 = bodem- of storingsgekraak
  // r.parts[i] > r.threshold = voorwerp i draagt hoorbaar bij; r.fromLine = hoek voor een XY-scherm
}
```

Coördinaten: `x` in cm langs de zoekbaan, `depth` in cm onder het maaiveld. In een 3D-spel: gebruik de horizontale afstand tussen schijfmidden en voorwerp als `dx` (√(Δx²+Δy²)).

Tonen (zoals in de simulator): 2/3/4/5 tonen met grenzen (discriminatie, 76) / (disc, 76, 84) / (disc, 35, 60, 84) en frequenties 202/717 Hz (2 tonen), 202/518/644 Hz (3 tonen); Full Tones `150 + ID·7,5 Hz`; Pitch `260 + sterkte·620 Hz`. Onder de discriminatie: ijzertoon op het ijzervolume, of stil.

---

## 4. Data verbeteren met metingen

Vul per voorwerp twee gemeten getallen in en roep `calibrate()` opnieuw aan:

1. **refDepth** – meet met de referentie-opstelling de diepte waarop het voorwerp nog net hoorbaar is.
2. **tau** – lees het target-ID af op 14 kHz en reken terug: `tan φ = 10^((ID − 10)/89 · 2,301 − 0,699)` en `τ = tan φ / (2π·14000)` (in seconden; ×1e6 voor µs). Alleen voor niet-ijzerhoudende voorwerpen.

Voor bodems: de getoonde bodembalanswaarde na balanceren is **gb**; meer ruis bij dezelfde instellingen betekent een hogere **mineral** of **viscosity**.

---

## 5. Data (JSON)

```json
{{DATA}}
```

---

## 6. Referentie-implementatie (JavaScript, geen afhankelijkheden)

```js
{{CODE}}
```

---

## 7. Testwaarden voor je port

Schone grond, volle gevoeligheid, reactiviteit 0,4, 28 cm schijf, 2 cm hoog, balans 88.

{{TESTS}}
