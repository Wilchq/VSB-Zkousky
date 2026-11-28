# VŠB Zkoušky

Webová aplikace na učení ke zkouškám: kartičky s opakováním v rozestupech (SM-2), kvízy
a zkušební testy. Běží zdarma na GitHub Pages, funguje offline a jde nainstalovat na mobil.

**Adresa:** https://wilchq.github.io/VSB-Zkousky/

> 🚧 Aplikace se staví po milnících (viz `docs/zadani.md`). Plné README přibude v posledním milníku.

## Spuštění lokálně

```bash
npm install
npm run dev
```

Další příkazy: `npm test`, `npm run typecheck`, `npm run lint`, `npm run validate:content`, `npm run build`.

## Nasazení na GitHub Pages

Nasazuje se automaticky přes GitHub Actions při každém pushi do `main`
(pull requesty se jen kontrolují). Jediný ruční krok – jednou nastavit:

**Settings → Pages → Build and deployment → Source = „GitHub Actions“**
