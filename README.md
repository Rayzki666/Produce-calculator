# Produce Calc NZ

A mobile-first, offline-capable PWA for NZ fresh produce salespeople and category managers: fast calculators for daily pricing, unit conversion, and promo negotiation. No backend, no accounts — pure client-side static files.

Built for one-handed phone use in coolstores and during phone negotiations: big touch targets, live results as you type, dark mode by default.

## Calculators

**Pricing tab**
- **GP% Calculator** — enter any two of cost / sell / GP%, the third is calculated live (last two fields you touched drive the third). Shows markup% and $ margin. Per kg / ctn / unit label toggle.
- **GST Quick Calc** — excl ↔ incl at NZ GST 15%, with the GST component shown separately.
- **Retailer Margin** — retailer presets (Costco, Foodstuffs NI, Woolworths, Pak'nSave, New World, Independents) with editable target GP% that persists. Retail → max sell price, or your sell → indicative retail.

**Convert tab**
- **Carton ↔ kg ↔ Unit** — enter any one price, the other two convert live. Save named product presets (e.g. "Pineapple 7s — 12kg, 7 units") for one-tap recall.
- **Count Size** — tray weight + count → g/fruit and $/fruit, plus a quick-compare table across counts.
- **Pallet & Truck** — TI × HI → cartons, kg and $ per pallet and per truck.

**Promo tab**
- **Promo Funding** — promo retail + retailer GP% + your normal sell → funding per unit / carton / total, and your GP at the funded price. Shows "No funding needed" when your price already works.
- **Markdown vs Dump** — side-by-side loss comparison with the better option highlighted.

Every calculator has a **Copy result** button that puts a clean one-line summary on the clipboard for pasting into emails/WhatsApp. All inputs are remembered (localStorage).

## Formulas

All math lives in [`calc.js`](calc.js) and is verified against the worked examples from the project brief by [`test.js`](test.js):

```
GP%            = (sell − cost) / sell × 100
markup%        = (sell − cost) / cost × 100
incl GST       = excl × 1.15        excl GST = incl ÷ 1.15
max sell       = (retail ÷ 1.15) × (1 − retailerGP%)
funding/unit   = normal sell − (promoRetail ÷ 1.15) × (1 − retailerGP%)
markdown loss  = qty × cost − qty × sellThrough% × markdownPrice (+ dump on unsold)
dump loss      = qty × cost + qty × dumpCost
```

## Development

No build step — plain HTML/CSS/JS.

```sh
# run locally (any static server; service worker needs http(s), not file://)
npx serve .

# run the formula tests
node test.js

# regenerate PWA icons
python3 tools/gen_icons.py
```

When you change any asset, bump the `CACHE` version in `sw.js` so installed clients pick up the update.

## Deployment

Static files only — deploy anywhere.

**GitHub Pages:** repo Settings → Pages → Source: *GitHub Actions*. The included workflow (`.github/workflows/pages.yml`) deploys the repo root on every push to `main`.

**Vercel/Netlify:** point at the repo root, no build command, output directory `.`.

## Install as an app

Open the deployed URL on your phone → browser menu → "Add to Home Screen" / "Install app". Once loaded, it works fully offline (airplane-mode safe).
