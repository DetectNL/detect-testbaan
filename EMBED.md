# Detect Testbaan op de Detect-website

Er zijn twee manieren. Beide werken met dezelfde code.

## 1. Insluiten met een iframe (aanbevolen, het snelst)
Host de Testbaan apart (bijvoorbeeld Netlify op `testbaan.detect.nl`) en zet dit op een pagina van detect.nl:

```html
<iframe id="detect-testbaan" src="https://testbaan.detect.nl/simulator/xp-deus-ii/?embed=1"
        title="Detect Testbaan – XP DEUS II" style="width:100%;border:0;min-height:900px"
        allow="autoplay" loading="lazy"></iframe>
<script>
  // laat het iframe meegroeien met de inhoud
  window.addEventListener('message', function (e) {
    if (e.data && e.data.type === 'detect-testbaan:height') {
      document.getElementById('detect-testbaan').style.height = e.data.height + 'px';
    }
  });
</script>
```

- `?embed=1` verbergt de kop, menubalk en voettekst van de Testbaan, zodat alleen de simulator in jullie eigen pagina staat. Links binnen de Testbaan houden `embed=1` vast.
- Andere modellen: `/simulator/xp-icon/`, `/simulator/xp-icon-x/`, `/simulator/xp-orx/`, `/simulator/xp-deus/`, `/simulator/xp-xtrem-hunter/`. Engels: `/en/simulator/...`.
- Een fabrieksprogramma direct openen: `?embed=1&program=park`.
- In `netlify.toml` staat welke domeinen de Testbaan mogen insluiten (`frame-ancestors`). Pas dat aan als jullie site op een ander domein draait.

## 2. Onder een eigen pad van detect.nl (bijv. detect.nl/testbaan/)
Bouw met een basispad en zet de inhoud van `dist/` in die map op de webserver:

```bash
npm install
BASE=/testbaan SITE_URL=https://www.detect.nl/testbaan npm run build
```

Alle links, afbeeldingen en scripts beginnen dan met `/testbaan/`.

## Let op
- Het geluid gebruikt een AudioWorklet: de pagina moet via https (of localhost) geladen worden, niet door een bestand te dubbelklikken.
- Browsers starten geluid pas na een klik; de knoppen "Zelf zwaaien" en "Start zwaaien" doen dat.
