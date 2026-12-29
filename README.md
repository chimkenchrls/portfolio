# Portfolio

[![Check & Deploy](https://github.com/chimkenchrls/portfolio/actions/workflows/deploy.yml/badge.svg)](https://github.com/chimkenchrls/portfolio/actions/workflows/deploy.yml)

Personal portfolio of Kenneth Charles Valdez, a BS Computer Science student and aspiring DevOps engineer.

Live site: https://www.kencharles.me

GitHub Pages mirror: https://chimkenchrls.github.io/portfolio/

## Overview

The portfolio uses semantic HTML, vanilla CSS and strict TypeScript. Vite serves the source modules during development and bundles them into static HTML, CSS and JavaScript in `_site/`; rarely used parts, such as the game, load on first use. The browser loads no framework or npm runtime dependencies. Node and the Cloudflare Worker share the same content file with the frontend.

## Features

- A framed portrait with a chrome sweep, a photo deck and a scroll-driven project gallery
- Light theme by default, with a saved light/dark toggle
- Project showcase with desktop and mobile screenshots
- Live GitHub contribution calendar
- Pixel CK in the notch, with a Gemini portfolio chat (optional private Node server)
- Interactive terminal for contact details
- A small endless-runner game, chimken (press Alt + K)
- Motion that respects the reduced-motion setting, and full keyboard navigation

## Project structure

```text
index.html        Page shell
404.html          Not-found page
style.css         Styles
src/main.ts       Browser entry point
src/core.ts       Pure logic shared with the Node tests
src/types.ts      Content and interaction types
src/              Home, rendering, routing, forms, navigation and interactions
vite.config.mjs   Relative paths, versioned content and static files
tsconfig.json     Strict TypeScript settings
assets/data.js    All editable content
assets/           Images, icons, fonts, resume
tests/            Unit tests (node:test)
tests/e2e/        Browser checks (Playwright, run locally)
server.js         Optional local site + Gemini server (Node.js 22+)
server/chat.js    Portfolio grounding, input validation, and provider requests
server/contact.js Contact form validation and the Resend request
docs/             API setup, Now and demo clip guides
worker/           Cloudflare Worker: chat, pokes and contact
scripts/          One-off image tooling (responsive-images.mjs)
wrangler.toml     Worker configuration (no secrets)
vercel.json       Vercel build and output settings
.github/          CI/CD workflow
```

## Running locally

Internal page links update the main content through the History API while keeping
the notch, the footer and their state mounted. Back/Forward restore the visited page
and its scroll position. Direct URLs and page refreshes still work as ordinary static
pages. A click or key skips the one-second opening animation.

Use Node 24 or Node 22.18+ with npm. Install the development dependencies once and start Vite.

```bash
npm ci
npm run dev
```

Open the URL Vite prints, usually http://localhost:5173. Vite transforms TypeScript as you edit. A plain file server at the repository root cannot run the source modules.

For a production preview, run `npm run build` followed by `npm run preview`. The build checks types before writing `_site/`. Run `npm run typecheck` to check types on their own.

For local API testing, run `npm run serve` and open http://localhost:8787. This builds the site first.

For live AI chat, copy `.env.example` to `.env`, add `GEMINI_API_KEY`, run `npm run build`, then run `node --env-file=.env server.js`. Open http://localhost:8787. The API key stays on the server. See [assistant setup and hosting](./docs/assistant.md).

## The poster

The name rises one word at a time as the portrait settles. The HTML reserves
three lines on phones, and the browser preloads the Latin subsets of Geist and
Instrument Serif italic from `assets/fonts/`. Every font, Geist Mono included,
is self-hosted there with its OFL licence; nothing loads from Google Fonts. A tap, key or wheel input skips the entrance.

A chrome sweep crosses the portrait every five seconds. Move the pointer
over the portrait to preview the finish. Click, tap or press Enter or Space to
turn the whole portrait silver. Press again to return to color, even mid-transition.
The textured reveal uses `assets/burn-noise.png` and is instant with reduced motion.
The header and footer share a saved theme setting. Press T to switch themes.

The cutout is `assets/hero-cutout.webp` on every screen, with its chrome twin
`assets/hero-chrome.webp` (same 676×780 size and silhouette), made from transparent PNGs with
`magick in.png -channel A -fx "a<0.12?0:a" +channel -trim +repage -resize x780 -quality 82 -define webp:alpha-quality=90 -define webp:method=6 out.webp`.

`assets/favicon-192.png`, `assets/apple-touch-icon.png` and `assets/grain.png` are 8-bit palette PNGs, made with Pillow's libimagequant
(`python3 -c 'import sys; from PIL import Image; Image.open(sys.argv[1]).quantize(256, method=Image.Quantize.LIBIMAGEQUANT, dither=Image.Dither.NONE).save(sys.argv[2], optimize=True)' in.png out.png`).
The grain has only 42 colours, so its palette copy is pixel-identical.

## The scroll story

The rounded frame stays fixed as the page moves underneath it. Home and the inner pages share the same navigation, theme switch and backlit background.
Projects, Stack, Resources and About stay visible beside CK. Click CK to go home on desktop or tap him to open the phone menu.

About combines the bio, photo deck and four animated skill illustrations.
Poke CK beside the name with a click, tap, Enter or Space. The hint briefly shows
the same count as the footer. Five quick pokes make CK dizzy. The
Selected projects heading appears first, then five screenshots scroll across it.
Use the left and right arrow keys in the gallery or select a screenshot or caption
to open the case study. Reduced motion shows all five projects in a static grid.

The GitHub calendar appears below the tools on Home and on the Stack page.
Open `./#github` to reach it directly. The graph reserves its space while loading.
If the data source is unavailable, the profile link remains usable. Certificates
open in the image viewer. The contact form precedes the footer, which stays
stationary while the page scrolls off it when there is enough room.

Every page except Home ends on a closing panel just above the footer: "Open to OJT / Internship", **Let’s build something together.**, one line about what you are looking for, and Get in touch, which opens the message form (it rises in). It fades and zooms in as it scrolls into view.

A big footer on every page holds what CK's menu used to: CK to poke with the shared
count, the email as a big headline with a copy button, then four labelled columns (CK, Pages, Elsewhere: GitHub · LinkedIn · Résumé · Links · Contact, and With CK: Chat with me, Play
chimken, the theme toggle), and the time in
the Philippines. When it fits the window the page slides up off it. Nothing moves
under reduced motion.

## Updating content

All content lives in [`assets/data.js`](./assets/data.js). Use `null` for anything that is not ready yet; the page shows a "coming soon" state in its place.

Common edits in that file:

| Change | Where to edit |
| --- | --- |
| Add a tool to Stack | `stack[].items`; put its SVG in `assets/icons/stack/` and use the filename without `.svg` as `icon` |
| Show a project beside a tool on Stack | Add the matching tool name to that project's `tags`; project links are derived automatically |
| Update the short Home project description | The project's `summary` and `kind` |
| Choose the Home gallery order | `featured` followed by `showcase.additionalProjects`, using project slugs |
| Change About's degree fact | `education[].short` (e.g. `"BSCS"`) and `year` (e.g. `4`); `null` hides it |
| Add a resource | `resources[].items`: `name`, `note`, `href` (or `null`), and an `icon` from `assets/icons/stack/` (or `null` for none) |
| Update the resume | Keep `resumePage` and `assets/resume.pdf` in step |
| Add or replace a screenshot, cover, Outside photo or certificate image | Then run `node scripts/responsive-images.mjs` (needs ImageMagick 7 with WebP) and commit what it writes |

The public resume page and downloadable PDF omit phone numbers. When replacing `assets/resume.pdf`, remove private contact details and embedded document metadata before publishing; keep a separate private copy for direct applications.

Images are served at the size they are drawn. `scripts/responsive-images.mjs` reads `assets/data.js`, writes 320, 640 and 960 px wide WebP copies (`<name>-<width>w.webp`, quality 80, never wider than 90% of the original) of every project screenshot and Outside photo beside the original, and records every shown image's pixel size and copies in `src/image-sizes.mts`. The page gives each `<img>` its width and height and, through `setImage` in `src/dom.ts`, a `srcset` with `sizes` matching its CSS width; the image viewer and link previews keep using the originals. `tests/images.test.js` fails when a shown image is missing from the list or a copy is missing or the wrong size.

Home's gallery uses each project's optional `summary` and `kind` for their short description and type label, falling back to the full description and first tag. Full project cards and case studies keep their detailed descriptions.

Each case study has a shareable URL such as `./project-kepler.html`. Older `./?view=case&p=kepler` links still open the article. Copy link always uses the static URL on the canonical domain. The build uses the project summary and the first available cover, desktop screenshot or bot avatar for link previews. Keep `previewSize` in sync with that image’s pixel width and height.

**Links** (`./?view=links`) is in the footer. `linksPage` defines the heading and the Social/Work groups; each row reads its destination from `profile`. Set `profile.discordUrl`, `profile.tiktok` and `profile.facebook` to HTTPS profile URLs (or `null`). Discord copies `profile.discord` while its URL is missing. LinkedIn, GitHub, email and resume reuse the existing profile fields; missing destinations show a non-clickable "Coming soon" row.

The **More about me** page (`./?view=more`) opens with `more.title`, the centered Outside the IDE photo deck, the profile name and role, and `more.intro`. Full-width Experience and Education rows reuse the same content as Home, followed by the terminal.

**Resources** (`./?view=resources`) is in the notch and the footer, with its title and introduction in `resourcesPage`. `resources` lists the groups (Tools, Skills, Plugins, and Behind the portfolio), laid out like the Links page. Each item has a `name`, a short `note`, an `href` (opens in a new tab; `null` shows it without a link), and an `icon` from `assets/icons/stack/` with an optional brand `color`. Items without an icon show just the name and note.

The photo deck fans out around the active photo, with up to three neighbors on either side and a clickable position dot per photo. Tap/click, swipe, or use Enter/arrow keys to shuffle; holding reveals color. `outsideHint` controls the hint text, and `outside` supplies the photos. The Live Photo plays only when active, on screen and motion is allowed.

Certification entries use `status: "in-progress"` or `"completed"`, with a completion `date` (or `null` while in progress). Put certificate photos (JPG, PNG, WebP) in `assets/certifications/` and set each entry's relative `photo` path. Leave missing assets `null`. Completed entries with a photo open a full-color viewer. Use its buttons or the left and right arrow keys to move between certificates. Entries without a preview show a certificate icon. For completed entries without a photo, an optional `link` opens issuer verification.

Optional `photoCrop: { aspectRatio, positionY }` crops the thumbnail and enlarged photograph using CSS, preserving the original image file. `aspectRatio` is the visible width divided by height and `positionY` is its vertical object position from 0 to 100 percent. Asset sources and image-edit prompts are recorded in [`assets/certifications/README.md`](./assets/certifications/README.md).

## Testing

```bash
npm test
```

The browser checks need Docker and Vite on port 8000. Start `npm run dev -- --port 8000` in another terminal.

```bash
tests/e2e/run.sh
```

## Deployment

[`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) runs on every push and pull request:

1. Install dependencies from the lockfile, check TypeScript and build the site
2. Run the Node tests, including isolated production builds
3. HTML validation of every built page in `_site/` (`html-validate`)
4. Offline link and asset check of every built page (`lychee`)

Vercel deploys pushes to `main` through the connected repository. GitHub Pages deploys after the workflow checks pass. Both publish only `_site/`, which contains `index.html`, the generated `project-<slug>.html` case studies, `404.html` and `assets/`. Vite hashes scripts and styles, and the content script has a version based on its contents.

The Cloudflare Worker is deployed separately with `npx wrangler deploy`; pushing the website does not update its API. For chat, contact, and the shared poke counter, see [API setup](./docs/assistant.md).

## Contact

- Email: valdez.kennethcharles@gmail.com
- LinkedIn: https://www.linkedin.com/in/kennethcharlesvaldez
- GitHub: https://github.com/chimkenchrls
