# utkarshkingh.github.io

Personal site for Utkarsh Singh: **Projects** (default), **Resume** and **Contact** pages, with live in-browser demos:

- **Real-time fraud detection**: the Kafka → Spark + XGBoost → alerts pipeline with Airflow and MLflow retraining, a simulated load of about a million payments a second, latest alerts and an adjustable alert threshold.
- **Agentic trading bot**: candlestick chart with the agent's paper trades, target and stop-loss; the repo's five strategies, price levels, stop-loss and position sizing ported to JavaScript.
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
assets/js/main.js       pages, clock, guilloche band, cursor loupe, seals, resume
assets/js/ta-core.js    trading port: indicators, ensemble, risk, levels, sizing, paper trading
assets/js/fraud.js      fraud stream demo
assets/js/trading.js    trading agent demo
assets/js/diagram.js    diagram-to-code demo
assets/fonts/           Archivo and JetBrains Mono (woff2)
assets/og.png           link preview image
```

## Resume marks

Each organisation on the Resume page shows a seal with its initials. To show an official logo instead, put the image in `assets/logos/` and add `data-logo` to that entry's mark in `index.html`, for example:

```html
<span class="cv-mark" data-mono="RB" data-sig="0" data-logo="assets/logos/roland-berger.svg"></span>
```

## Credits

- [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus-Type and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), both under the SIL Open Font License 1.1 (licences in `assets/fonts/`), packaged by [Fontsource](https://fontsource.org).
