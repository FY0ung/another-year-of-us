# Across the Stars — Our Little New Year

A tiny interactive 3D world for two people celebrating New Year 2027 in two places:
a cottage on a hill, a Polaroid booth, a travel scrapbook, a sky to send wishes into, and a sealed letter.

Plain HTML, CSS and JavaScript. Three.js (vendored in `vendor/`) draws the world; the book,
the Polaroid and the letter are CSS 3D. There is no build step, no backend and no account.

## Run it

ES modules need a local server (opening `index.html` from the file system will not work).

```bash
cd across-the-stars
node serve.mjs            # then open http://localhost:5173
```

No Node? `python3 -m http.server 5173` in the same folder does the same job.

## Make it yours

Everything personal lives in **`js/config.js`**.

| What | Where |
| --- | --- |
| The two places and time zones | `places` (Townsville uses the IANA zone `Australia/Brisbane`; any IANA zone works) |
| Which midnight the countdown follows first | `newYear.countdownFollows` |
| Photos offered in the Polaroid booth | `photos` |
| **Our timeline**: dates, titles, captions, photos | `js/memories.js` |
| What's written on the diary's cover | `scrapbook.cover` |
| Scrapbook dedication and closing words | `scrapbook` |
| The letter | `letter` |
| Secret star messages, the toast, the constellation | `surprises` |
| The empty frame | `nextAdventure` |

### Adding photos and videos

1. Put them in `~/Desktop/book`, named `DD_MM_YY(number)` with the Buddhist year: `25_12_68(1).JPG` is the first photo
   of 25 December 2025, `02_01_69(2).MOV` the second thing from 2 January 2026, a video.
   Photos can be JPG, PNG, WebP or HEIC; videos MOV, MP4 or M4V.
   For a memory rather than a day, use a group name: `between(1).PNG` goes to "The Days Between". Groups are listed in
   `scripts/photo-groups.json`, each with the `id` of its memory from `js/memories.js`; add a line there to make another.
2. Run this in the project folder, then reload the page:

```bash
node scripts/sync-memories.mjs            # import what is new or changed
node scripts/sync-memories.mjs --check    # only say what would happen
node scripts/sync-memories.mjs --watch    # keep importing while you add files
node scripts/sync-memories.mjs --source ~/Pictures/another-folder
```

Run it as often as you like; unchanged files are skipped. Each file goes to the memory with its date (dates between
4 January and 8 November 2026 go to "The Days Between"). Several events on one day share that day's photos and videos.
Number `(1)` is the featured one. A date with no memory, a group that isn't set up, or a name that can't be read is listed and left out. A file that
is still being copied is picked up on the next run.

- The source folder is only read, never changed. Removing a file from it does **not** remove the imported copy; to take
  something out of the book, delete its entry from `scripts/memories-import.json`, remove it from the source folder, and run
  the script again.
- Copies go to `assets/photos/memories/`, upright, with location and device details left out. Photos are saved in two sizes.
- Videos become MP4 (H.264 with AAC sound), which every browser plays, plus a still for the page. One that already is that is
  copied without re-encoding. They are never enlarged: up to 30 seconds stays at most 1080p, up to 2 minutes 720p, longer 540p.
- `js/photos.generated.js` (what the book shows) and `scripts/memories-import.json` (which file became which) are written by
  the script. Titles, captions and dates in `js/memories.js` are never touched.
- To write on the photo borders, add `photoCaptions: ['first', 'second']` to a memory.
- It needs a Mac, because it uses macOS's own image and video tools. Nothing is uploaded. The website itself needs none of this.
- **These are private.** Anyone who can open a hosted copy of this folder can open `assets/photos/memories/` too.

A memory with nothing yet keeps its placeholders. Once it has some, its page lays itself out for that number: one large,
two overlapping, one large with two small, or a selection with a "+3" that opens the rest. Nothing is ever cropped. Videos
have a play button; they open in the viewer, start only when play is pressed, and stop when it closes.

**Scrapbook:** `js/memories.js` holds every memory in date order. Each has a stable `id`, a date, title, location,
caption, `layout`, and any number of photos; tickets, labels, a drawing, a sticker and a 3D pop-up are optional.
Pages show the first few photos and a "+2" badge opens the rest full size. To add a memory, copy a block, give it a new
`id`, and the page count, progress bar and letter lock follow on their own. Notes marked "To confirm" are details still missing.

- Two-page layouts: `reunion`, `adventure`, `everyday`, `newyear`, `goodbye`, `distance`, `journey`, `stroll`, `anniversary`, `horizon`
- One-page layouts (`size: 'page'`): `adventure`, `everyday`, `arrival`, `homeward`
- Pop-ups: `cable-car`, `castle`, `mountains`, `flight-path`, `skytree`, `fuji`, `kamakura`, `shibuya`, `carousel`, `night-street`, `home-thailand`, `home-townsville`
- Drawings: `suitcases`, `suitcase-flowers`, `waterfront`, `window-seat`, `singapore`, `two-planes`, `sushi`, `packed-bags`, `homeward`
- The empty last spread ("The Story Isn't Over.") is `scrapbook.closing` in `js/config.js`; it always follows the newest memory

**Sound:** every sound is synthesised in the browser and stays off until the speaker button is pressed.
To use recordings instead, add files to `assets/audio/` and list them under `audio.files`.

## Handy URLs while testing

| URL | Effect |
| --- | --- |
| `?skipintro` | Go straight to the world |
| `?reset` | Clear saved progress (found chapters, wishes, letter lock) |
| `?now=2026-12-31T16:59:50Z` | Pretend it is this moment, to watch midnight arrive (17:00 UTC is midnight in Bangkok, 14:00 UTC is midnight in Townsville) |
| `?motion=reduced` | Force calmer motion (`?motion=full` forces it off) |
| `?webgl=off` | See the no-3D fallback |
| `?quality=low` | Use the mobile rendering settings on a desktop |

Parameters combine: `?skipintro&now=2026-12-31T16:59:50Z`.

## The six chapters

1. **The Invitation**: a star falls and lands beside the cottage.
2. **Our Little World**: drag to orbit; glowing dots mark what can be touched (they are also real buttons, so Tab and Enter work).
3. **Polaroid Booth**: choose or add a photo, press the shutter, watch it develop, caption it, download a PNG.
4. **The Places We've Been**: a scrapbook with page turns on desktop. On upright phones and tablets each memory is one tall page: scroll to read, swipe or use the buttons to turn.
5. **Make a Wish, Light the Sky**: write a wish, drag the star upward (or use the launch button), tap the sky for more, Grand Finale.
6. **A Letter for 2027**: unlocks after every memory has been read and one firework launched. "Open it anyway" is always offered.

Hidden: the telescope, the two mugs, three bright stars, the empty frame inside the cottage, and the date on the anniversary page.

## What is prototype-only

- **Single visitor.** Nothing is shared between two devices. Wishes, fireworks, photos and progress live only in the
  browser that made them (`localStorage`). Each person sees their own sky.
- **No backend, no uploads.** Photos chosen in the booth never leave the device.
- **Photos are placeholders** in the scrapbook and the booth until real ones are added; the surprise messages are samples.
- **Sound is synthesised**, not recorded.
- **Hosting is not set up.** For someone else to open it, the folder has to be served from somewhere they can reach.

### Adding real-time sync later

Everything that would be shared already passes through one place: `session.publish()` in `js/util.js`
(`wish:launched`, `photo:taken`, `scrapbook:page`, `letter:opened`, `finale:started`).
Give `session.transport` a `send(event)` and call `session.receive(event)` for events arriving from the other person,
then subscribe with `bus.on('session:wish:launched', …)` to replay them.

## Loading screen

The house lights its windows, and the two hearts draw closer, as the page really loads: files count for the first 60%,
then the steps `js/main.js` reports with `loader.step()`. If you add a script that the first view needs, add it to the
`modulepreload` list in `index.html` too, so it downloads early and is counted.

## Files

```
index.html          markup for every panel and overlay, and the loading screen (its styles and script are inline so it appears first)
css/style.css       interface, paper, book, envelope
css/ui.css          the clay interface: colours, buttons, clock, navigation tray, cards
css/timeline.css    scrapbook timeline pages
css/lovebook.css    how the pages sit in the diary, and its colours
css/desk.css        the cream desk, and the back button on it
css/phone.css       the scrapbook on upright phones and tablets
js/config.js        all editable content
js/main.js          renderer, camera rig, picking, chapter flow, wishes
js/kit.js           clay materials and modelling helpers (soft bevels, arches, hearts, tiles, flowers)
js/cottage.js       the pastel cottage, inside and out
js/world.js         sky, hill, garden, trees, lights (procedural)
js/props.js         table, instant camera, scrapbook, letter, bench, telescope, fireworks clearing
js/fireworks.js     particle system and the five firework styles
js/polaroid.js      booth flow and PNG export
js/memories.js      our timeline: every memory in the scrapbook
js/photos.generated.js  which imported photos and videos belong to which memory (written by the script)
scripts/sync-memories.mjs   photo and video import; convert-photo.js, read-video.js and strip-video.js help it
js/scrapbook.js     the book, page layouts, progress, photo viewer
js/lovebook.js      the clay diary itself: covers, heart, rings, page layers, ribbon, opening
js/memory-desk.js   the keepsakes on the desk around it, drawn once per window size
js/scrapbook-art.js paper drawings
js/dioramas.js      3D pop-up scenes
js/letter.js        envelope and letter
js/clocks.js        two clocks and the countdown (Intl time zones, daylight saving aware)
js/audio.js         synthesised sound
js/textures.js      procedural textures and sample photos
js/util.js          tweens, event bus, saved progress, session seam
assets/loader/      the little house on the loading screen; scripts/loader-house.html redraws it if the cottage changes
serve.mjs           tiny local server
vendor/three/       Three.js r188 (MIT)
assets/fonts/       Caveat, Cormorant Garamond, Nunito Sans, Mali (SIL Open Font License; licences alongside)
```
