# utkarshkingh.github.io

Personal site for Utkarsh Singh. Everything fits on one screen with no scrolling. The projects float on the desk as small live windows that you can drag, throw and maximise, with the original logos of the main skills from the resume drifting in between. **Resume**, **Contact** and **More work** open as windows over the desk. Each window has its own link (`#fraud`, `#trading`, `#diagram`, `#resume`, `#contact`, `#more`), and Back or Esc closes it. The live in-browser demos:

- **Real-time fraud detection**: the Kafka → Spark + XGBoost → alerts pipeline with Airflow and MLflow retraining, a simulated load of about a million payments a second, latest alerts and an adjustable alert threshold.
- **Agentic trading bot**: the agent loop replayed day by day (get prices, run five strategies, decide, place the order) with candlesticks, buy and sell markers, target and stop-loss, order tickets and an order book in euros; the repo's strategies, price levels, stop-loss and position sizing ported to JavaScript.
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
assets/js/main.js       clock, guilloche band, cursor loupe, seals, resume
assets/js/desk.js       one-screen desk: window layout, skill tiles, drag, parallax, maximise, routing
assets/logos/stack/     original logos of the main skills (SVG)
assets/js/ta-core.js    trading port: indicators, ensemble, risk, levels, sizing, paper trading
assets/js/fraud.js      fraud stream demo
assets/js/trading.js    trading agent demo
assets/js/diagram.js    diagram-to-code demo
assets/fonts/           Archivo and JetBrains Mono (woff2)
assets/og.png           link preview image
```

## Resume marks

Each organisation on the Resume page shows its logo from `assets/logos/` (file names in `assets/logos/README.txt`). If a file is missing, that entry shows a seal with the organisation's initials instead.

## Credits

- [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus-Type and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), both under the SIL Open Font License 1.1 (licences in `assets/fonts/`), packaged by [Fontsource](https://fontsource.org).
- Stack logos in `assets/logos/stack/` (original artwork, self-hosted SVG): most from [Devicon](https://github.com/devicons/devicon) v2.16.0 (MIT); LangGraph, LangChain, Hugging Face and MCP from [LobeHub Icons](https://github.com/lobehub/lobe-icons) v1.60.0 (MIT); MLflow from the [MLflow repository](https://github.com/mlflow/mlflow). The logos are trademarks of their owners and are shown only to name the tools used.
