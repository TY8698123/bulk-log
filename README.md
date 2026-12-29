# Bulk log

A small phone app for eating enough to gain weight: one-tap favourites, barcode scanning, meal suggestions based on what is left today, water, and a weight goal that adjusts your calories.

There is no account and no server. Everything you log stays in the browser on your phone, unless you choose to [send daily totals to your own Google Sheet](google-sheet/README.md). A barcode scan sends only the barcode to [Open Food Facts](https://world.openfoodfacts.org), and a brand search sends only the words you type. Meals you describe are worked out on the phone, and progress photos never leave it.

## Put it on an iPhone

1. In this repository: Settings, Pages, Deploy from a branch, `main`, `/ (root)`, Save.
2. Open the address GitHub shows in Safari.
3. Tap Share, then Add to Home Screen, and open the app from there before setting it up. The home screen app keeps its own log, separate from Safari.

## Change it

There is no build step. Built-in foods and combinations are in `js/foods.js`, calculations in `js/logic.js`, online food search in `js/find.js`, the reading of typed meals in `js/describe.js` (food data in `data/usda.json`, made by `tools/usda.py`), photos in `js/photos.js`, screens in `js/app.js`. Change `VERSION` in `sw.js` and `js/app.js` with every release, or phones keep the old copy.

    npm start   # http://localhost:8080
    npm test

## Credits

Typed foods: USDA Food and Nutrient Database for Dietary Studies 2019–2020, public domain. Barcode data: Open Food Facts, Open Database License. Barcode reader: zxing-wasm 3.1.0, MIT, licence in `vendor/`.
