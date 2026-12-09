# Detect Testbaan

Realistische browsersimulator van XP-metaaldetectors (ICON, ICON X, ORX, DEUS, DEUS II, XTREM HUNTER), in het Nederlands en Engels, door Detect Metaaldetectors.

- Natuurkundig model (fase, grondbalans, maskering, bodemsoorten): `src/physics/model.mjs`
- Bewegingsdetector in de tijd (reactiviteit, overshoot, ruis): `src/physics/motion.mjs`
- Geluid zonder opnames (PWM, Square, Low Square, threshold, morphing): `src/client/xp-audio.js`
- Fabrieksprogramma's en instellingen uit de XP-handleidingen: `src/models.mjs`

## Bouwen
```bash
npm install
npm run build          # resultaat in dist/
node test/motion.test.mjs
```
Bekijken: `npx serve dist` en open http://localhost:3000 (geluid werkt niet via file://).

## Publiceren
- **Netlify**: koppel deze repository (instellingen staan in `netlify.toml`), of sleep de map `dist/` naar https://app.netlify.com/drop.
- **Detect-website**: zie [EMBED.md](EMBED.md).

Wat er veranderd is en welke aannames nog open staan: [WIJZIGINGEN.md](WIJZIGINGEN.md).

Geen officiële dienst van XP. Productfoto's en het Detect-logo zijn eigendom van de rechthebbenden.
