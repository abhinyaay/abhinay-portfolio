# Abhinay Kumar — Portfolio

A pencil-drawn room at night, built with three.js. Every object in the room opens a
section: the neon sign, the server rack, the TV, the monitor wall in the lab, the
whiteboard, the desk phone. There's also a "Read as a page" mode, a ⌘K palette, and a
small terminal (try `sudo hire abhinay`). The room sketches itself in on arrival. Switch
the desk lamp off and the skills light up as constellations; the fan blows loose paper
about and can be knocked over (pod-01 picks it up); the sky in the window follows the
time in Pune.

Plain static files: no build step, no npm. three.js 0.169.0 loads from jsDelivr via an
import map.

## Run locally

```bash
python3 -m http.server 5180
```

Then open <http://localhost:5180>. Add `?page` to the URL to start in page mode.

The plain Python server lets browsers cache ES modules, so hard-refresh (⌘⇧R) after
editing JavaScript.

## Where things live

| Path | What |
|---|---|
| `js/data.js` | All site copy. Facts come from the résumé (`assets/`), plus newer projects. |
| `index.html` | Static markup for every section (mirrors `data.js`; edit both). |
| `js/github.js` | The "Live from GitHub" section: merged PRs, repos, commits, fetched in the visitor's browser and kept for 10 minutes. No key. |
| `js/github-snapshot.js` | What it shows until GitHub answers. Refresh with `node tools/github-snapshot.mjs`. |
| `css/site.css` | Tokens, page mode, section components, print. |
| `js/room.js`, `js/room/` | The three.js room: objects, pencil-line engine, textures, robot, night sky and wind. |
| `js/app.js`, `js/ui/` | Modes, router, side panel, palette, terminal, sound, demo clips. |
| `css/room.css`, `css/ui.css` | Room labels and overlays. |
| `demos/` | Silent project clips + WebP posters (made from the `.jpg` originals). `preload="none"`: only posters load with the page. |
| `assets/share.jpg` | The preview image for shared links (1200×630). |
| `vercel.json` | Cache and security headers. |

## Deploy

Static site, any host works. Currently deployed on Vercel.
