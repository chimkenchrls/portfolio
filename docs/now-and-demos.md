# Now and project demos

`assets/data.js` holds the editable content. `now` is currently `null`, so the
Now section is hidden. When enabled, it appears only on More about me;
each item is a label and a short update. Use the date you actually edited it.
Add learning or personal updates only when you have something current to share.

## Demo clips

A project's optional `demo` contains `src`, `poster`, `captions`, `title`, and
`summary`, all in `assets/data.js`. Its optional `playLabel` changes the Play
button text; when omitted, the button uses `title`. Media stays under
`assets/projects/` and is shown on that project's case-study page with native
playback controls. Playback
does not start automatically; an accessible Play button sits over the poster.
Pressing it starts the clip and shows the native playback controls. Only metadata
loads initially.
Use `null` for projects without a recording.

The Ambiancy recording is a silent screen capture of the public player at
https://ambiancy.vercel.app/play, captured on 2026-10-15. The WebVTT captions and
summary explain the actual scene, volume, timer, sharing, and pause interactions.
The clip does not demonstrate audio output or a deployment pipeline. Private
projects need an accessible local environment or a recording from the owner.
