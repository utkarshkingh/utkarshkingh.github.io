# utkarshkingh.github.io

Personal projects page for Utkarsh Singh, with live in-browser demos of three projects:

- **Real-time fraud detection**: a simulated transaction stream with the repo's four fraud patterns, an adjustable alert threshold, and live precision and recall.
- **Agentic trading analyst**: simulated prices run through a JavaScript port of the repo's five-strategy ensemble and risk metrics.
- **Diagram to code**: a scan "reads" a BPMN diagram and writes the process code, with two-way highlighting between shapes and lines.

No framework, no build step, no tracking. Fonts are self-hosted, so the page makes no third-party requests.

## Run locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Deploy to GitHub Pages

1. Create a public repository named exactly `utkarshkingh.github.io`.
2. Push the contents of this folder to its `main` branch.
3. In the repository, open **Settings → Pages** and set the source to **Deploy from a branch**, `main`, folder `/ (root)`.

The site goes live at https://utkarshkingh.github.io within a minute or two.

## Structure

```
index.html
assets/css/site.css
assets/js/main.js       navigation, clock, guilloche band, project seals
assets/js/ta-core.js    technical-analysis port (EMA, RSI, MACD, ADX, Bollinger, Hurst, VaR)
assets/js/fraud.js      fraud stream demo
assets/js/trading.js    trading agent demo
assets/js/diagram.js    diagram-to-code demo
assets/fonts/           Archivo and JetBrains Mono (woff2)
assets/og.png           link preview image
```

## Credits

- [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus-Type and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), both under the SIL Open Font License 1.1 (licences in `assets/fonts/`), packaged by [Fontsource](https://fontsource.org).
- GitHub mark from [Octicons](https://github.com/primer/octicons) (MIT).
