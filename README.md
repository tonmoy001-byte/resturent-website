# resturent-website — restaurant concept

A static restaurant website **concept** (sample name/menu/photos — see below).
Photos currently load from the Pexels CDN; see `SOURCES.md`.

Built with the **Taste Skill** (Award Design Kit): direction draw
`proofs, light, foldout, macro, sampler` → chosen **light** (seed
3069333281), Instrument Sans, dark opening with a shaft of light on the
plate, then a light page below.

## What is sample / placeholder

Replace all of these with the real restaurant before launch:

- **Name** — "Ember & Oak" is a sample name.
- **Cuisine / story** — "cooked over fire" is a proposed direction, not confirmed.
- **Menu** — sample dishes and descriptions, **no prices** ("Price to add").
- **Photos** — Pexels sample photos (see `SOURCES.md`); use the restaurant's own.
- **Visit details** — address, hours, phone/WhatsApp, email, socials: all "to add".
- **FAQ answers** — sample answers.
- **Reservation form** — demo only. It validates in the browser and sends
  nothing. Connect it to phone/WhatsApp or a booking system before launch.

## Sections

Opening (offer + reserve), the room, signature dishes (tap for lightbox),
menu with tabs (starters / mains / desserts & drinks), kitchen story,
group occasions, visit details, FAQ, reservation form, footer.
Mobile menu, keyboard-friendly tabs/lightbox/form, reduced-motion support.

## Run it

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deploy later

Static files only — any static host works (GitHub Pages, Vercel, Netlify).
Push to `tonmoy001-byte/resturent-website` (currently empty, `main`) only
after the owner approves the concept. Site files to push: `index.html`,
`styles.css`, `script.js`, `font.css`, `menu.css`, `menu.js`, `OFL.txt`,
`README.md`, `SOURCES.md`, and `assets/*.jpg` (8 photos). The
`.taste-skill/` QA folder and `preview/` screenshots are not part of the site.
