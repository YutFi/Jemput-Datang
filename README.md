# Jemput Datang · Majlis Kesyukuran Insyirah & Afif

[![Live invitation](https://img.shields.io/badge/Buka%20Kad-yutfi.github.io%2FJemput--Datang-1F5C40?style=for-the-badge)](https://yutfi.github.io/Jemput-Datang/)

**Live link: <https://yutfi.github.io/Jemput-Datang/>**

An animated, mobile-first digital wedding invitation (kad kahwin digital) in Bahasa Melayu with an English toggle.
Guests tap a closed window, it knocks twice, the shutters swing open and the camera drifts through into a painted kampung scene where the couple's names are written in.
Plain HTML, CSS and JavaScript: no build step, no framework, nothing to install.

## Share it with guests

Send the live link, or add a guest's name so the window greets them personally:

```
https://yutfi.github.io/Jemput-Datang/?to=Pak%20Long%20Sekeluarga
```

`?to=` is shown under "Kehadapan / To". Use `%20` for spaces (most chat apps do this for you).

## Features

- **Ketuk-ketuk buka tingkap intro**: tap to knock (soft wood-knock sound and a short vibration on Android), wooden shutters swing open with a little give and rebound, the curtains (hung in front of the frame) sway in the draught, a warm light blooms and the view moves through the window.
- **Moving backgrounds**: a slow-drifting cloud sky behind the scene and a dusk sky with fireflies behind the closing "Terima kasih". Both are short seamless loops, muted and inline, and only play while on screen.
- **3D depth** (`css/depth.css` + `js/depth.js`, no libraries): the hero is built from layers at different depths (sky, scenery, names, curtains) that drift at different speeds when you scroll or tilt your phone (on iPhone the first tap asks for motion access). Further down, the couple card unfolds, the aturcara rows and countdown tiles flip over, the map opens like a book cover, the doa comes forward and the contact cards swing in like doors. With "Reduce motion" on, all of it stays but much gentler.
- **Hand-written names**: "Insyirah & Afif" is revealed like a pen stroke, then the date.
- Greeting, couple, live countdown to 10 April 2027, aturcara (schedule), location with Waze and Google Maps buttons, doa, WhatsApp and call buttons for the family, bottom menu.
- **Background song** ("Satu Shaf Di Belakangku", `assets/audio/satu-shaf.mp3`) that loops after the first tap; the spinning disc turns it off and on.
- **BM / EN** language toggle and a **larger text** toggle.
- Falling blossom petals and butterflies once the card is open.
- **Add to Calendar**: `assets/insyirah-afif.ics` (opens the phone's calendar, with a 1-day reminder) plus a Google Calendar link, in the Lokasi section.
- **Share preview**: Open Graph and Twitter tags with `assets/img/og-image.jpg` (1200x630) so the WhatsApp link preview shows the names and date. To change the words on that picture, edit `tools/og-image.html` and run `node tools/make_og.mjs` (then bump the `?v=` number after `og-image.jpg` in `index.html` so WhatsApp fetches the new picture).
- Short moments of petals and gold shimmer (hero opening, couple card, thank-you), and a "Ketuk untuk dengar muzik" bubble when the song is not playing yet.
- Digital card by Annur Daniela.

## Made for phones (iOS and Android)

- Videos are `muted` + `playsinline` with MP4 (H.264) first for iPhone and WebM for Android, plus a poster image if autoplay is blocked.
- The background song and the knock sound start on the first tap, as iOS and Android require. On iPhone the side silent switch can mute the knock sound.
- Full-height hero uses `svh`/`dvh` and respects the notch and home bar (`safe-area-inset`).
- The page stays still during the intro without the iOS bounce, and scrolling unlocks once the window is open.
- The watercolour scenery is pre-rendered to one small image, so mid-range phones don't run heavy SVG filters while animating.
- People who turn on "Reduce motion" or Data Saver get a still poster and an instant open.

## Run it locally

```bash
git clone https://github.com/YutFi/Jemput-Datang.git
cd Jemput-Datang
python3 -m http.server 8000
```

Then open <http://localhost:8000> (add `?to=Nama` to test the greeting). On a desktop, use your browser's device toolbar to see it as guests will on a phone.

## Hosting on GitHub Pages

The card is live at **<https://yutfi.github.io/Jemput-Datang/>**, published by GitHub Pages straight from the `main` branch (root folder). Every push to `main` updates it automatically, usually within a minute or two.

If you ever need to set it up again (for example on a copy of this repo): **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**. The address is always `https://<your-github-username>.github.io/<repository-name>/`, so a renamed repo or username changes the link (update it in this README and in the `canonical`, `og:url`, `og:image` and `twitter:image` tags at the top of `index.html`).

## Changing things

| What | Where |
| --- | --- |
| Names, date, schedule, venue, doa, contacts | `index.html` (each text has a `.ms` and `.en` version) |
| Countdown target | `js/app.js` (search for `2027-04-10`) |
| Colours, fonts, animation timing | `css/style.css` |
| Background videos | `assets/video/` (`sky-loop`, `lantern-loop`, each `.mp4` + `.webm`) and posters in `assets/img/` |
| Background song | `assets/audio/satu-shaf.mp3` (keep it under ~5 MB) |
| Painted scenery behind the couple | `assets/img/scene.webp` (source: `tools/scene-source.html`) |

To use your own footage, keep the same file names. Portrait (9:16), muted, 8 to 16 seconds and under ~1 MB keeps it quick on mobile data.

The bundled videos and scenery are generated by code, so there is nothing to license:

```bash
pip install numpy pillow          # and install ffmpeg
python3 tools/make_videos.py      # or: python3 tools/make_videos.py sky
node tools/prerender_scene.mjs    # needs Chrome and the local server above on port 8765
```

## Files

```
index.html                 page structure and SVG illustrations
css/style.css              design, window intro, reveal animations
css/depth.css              3D reveals, card folds, parallax layers
js/app.js                  intro sequence, countdown, language, sound, video control, auto-slide
js/depth.js                parallax (tilt and scroll) and section depth
assets/video/              looping background videos (.mp4 + .webm)
assets/img/                posters and the pre-rendered scene
assets/audio/              background song
tools/make_videos.py       generator for the two videos
tools/scene-source.html    source of the painted scene
tools/prerender_scene.mjs  renders scene-source.html to assets/img/scene.webp
tools/og-image.html        source of the link-share picture; tools/make_og.mjs renders it
```
