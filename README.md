# Across the Stars — Our Little New Year

A tiny interactive 3D world for two people celebrating New Year 2027 in two places:
a cottage on a hill, a travel scrapbook, a sky to send wishes into, and a sealed letter.

Plain HTML, CSS and JavaScript. Three.js (vendored in `vendor/`) draws the world; the book
and the letter are CSS 3D. There is no build step, no backend and no account.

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
| The two places and time zones | `places` (Townsville uses the IANA zone `Australia/Brisbane`; any IANA zone works); `lat` and `lon` of the first place set the sky |
| Which midnight the countdown follows first | `newYear.countdownFollows` |
| **Our timeline**: dates, titles, captions, photos | `js/memories.js` |
| What's written on the diary's cover | `scrapbook.cover` |
| Scrapbook dedication and closing words | `scrapbook` |
| The letter | `letter` |
| Secret star messages, the toast | `surprises` |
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
`id`, and the page count and progress bar follow on their own. Notes marked "To confirm" are details still missing.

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
| `?reset` | Clear saved progress (memories read, wishes, surprises) |
| `?now=2026-12-31T16:59:50Z` | Pretend it is this moment, to watch midnight arrive (17:00 UTC is midnight in Bangkok, 14:00 UTC is midnight in Townsville) |
| `?now=17:30` | The same with only a time: today at 17:30 in Bangkok. Without a zone, `?now=` always means Bangkok time (`?now=2027-06-21T18:45`); add `Z` or `+10:00` for another. Try `06:00`, `08:00`, `12:00`, `17:30`, `18:30` and `21:00` to see the sky change |
| `?motion=reduced` | Force calmer motion (`?motion=full` forces it off) |
| `?webgl=off` | See the no-3D fallback |
| `?quality=low` | Use the mobile rendering settings on a desktop |

Parameters combine: `?reset&now=2026-12-31T16:59:50Z`.

## The chapters

The page opens on the little world as soon as it has loaded; there is nothing to click through first.
The tray at the bottom opens every chapter at any time. The glowing dots open the same ones: both go through `handle()` in `js/main.js`.

- **Our Little World**: drag to orbit; glowing dots mark what can be touched (they are also real buttons, so Tab and Enter work).
- **The house**: choose one of the two and walk them to the front door, then press E (or tap the line that appears), or click the door and they walk there themselves. With nobody chosen, tapping the cottage is a visit without them. Downstairs is the living room, up the stairs is the bedroom, behind the green door is the gaming room, and behind the rose door in the left-hand wall is the kitchen; drag, swipe or use the arrow keys to look around. The way back is the pink front door, the back button or Escape.
- **Star Hop**: sit one of the two in the gaming chair and press E, or "Play Game" over the monitor. Catch all 12 stars and hop to the big one at the end. WASD or the arrows move, Space jumps (hold it to jump higher), Escape or P pauses; on a phone there is a stick and a jump button. "Exit Game" leads back to the chair. The quickest time is kept in this browser.
- **The Places We've Been**: a scrapbook with page turns on desktop. On upright phones and tablets each memory is one tall page: scroll to read, swipe or use the buttons to turn.
- **Make a Wish, Light the Sky**: write a wish, drag the star upward (or use the launch button), tap the sky for more, Grand Finale.
- **A Letter for 2027**: an envelope; break the wax seal to read it.

Hidden: the two mugs, three bright stars, the empty frame in the living room, and the date on the anniversary page.

### Adding a room

The rooms are a scene of their own. They are made ready a few milliseconds at a time while the garden is on show, and then kept for the whole visit, so going in or out never waits. Someone who is quicker than that still sees the garden, with a short note, until the rooms are ready.
Build the new one in `js/house.js` (or in a file of its own, as `js/gaming-room.js` and `js/kitchen.js` are) and give it an entry in `rooms` (its view, and where to stand coming in and going out) and in `MOOD` (its light by night and by day);
describe its floor and doors in `roomPlaces()` in `js/life-places.js`, so that they can walk in it; add its name to `house` in `js/config.js`, to the room selectors in `css/style.css` and `css/ui.css`, and to `isRoom`, `view()`, `arrive()`, `signpost()`, `goBack` and `handle()` in `js/main.js`. Two rooms that really stand side by side can share a door: give the way between them in `through`, and the view walks it without a blink.

## What is prototype-only

- **Single visitor.** Nothing is shared between two devices. Wishes, fireworks, photos and progress live only in the
  browser that made them (`localStorage`). Each person sees their own sky.
- **No backend, no uploads.**
- **Photos are placeholders** in the scrapbook until real ones are added; the surprise messages are samples.
- **Sound is synthesised**, not recorded.
- **Hosting is not set up.** For someone else to open it, the folder has to be served from somewhere they can reach.

### Adding real-time sync later

Everything that would be shared already passes through one place: `session.publish()` in `js/util.js`
(`wish:launched`, `scrapbook:page`, `letter:opened`, `finale:started`).
Give `session.transport` a `send(event)` and call `session.receive(event)` for events arriving from the other person,
then subscribe with `bus.on('session:wish:launched', …)` to replay them.

## Day and night

The sky over the little world is Bangkok's, right now, for everyone who opens it. `js/astro.js` works out where the sun and
moon are from the date, time and `places.home.lat`/`lon` in `js/config.js` (sunrise and sunset within a minute or two; no
network, no weather). `js/daylight.js` turns the sun's height into colours and light: `MOMENTS` near the top holds seven skies,
from night to midday, and everything between them is blended. The clocks, the countdown and the sky all read the time from `js/time.js`.

- The sun and moon travel left to right in a low arc behind the house, so they can be seen; their timing and the moon's shape are real.
  Some nights have no moon, and it is often up by day.
- The bright stars you can touch come out with the others after sunset.
- If `lat` or `lon` is missing, a plain approximate day is used: sunrise 06:15, sunset 18:15.

## The two of us

Two clay figures live in the garden, and come along into the house. Left alone they blink, look about, stroll, admire the flowers, look up at the sky or through the telescope,
and every half a minute or so do something together: a look, a wave, standing close, holding hands, or sitting on the bench.

- **Choose one** by clicking or tapping them (a ring and a small marker show who), then the grass to walk there. The bench and the telescope work too, and indoors the sofa (room for both), the armchair and the gaming chair, which turns to the desk once they sit. WASD, or a tap somewhere else, gets them up again. The other one carries on by themselves.
  Seats, the bed and the fridge also work with nobody chosen: whoever is nearer goes. On a visit without them, they are called in first.
- **The bed** (room for both): they sit on its edge, lie down and go to sleep under the blanket. Tap them, tap the bed again, press E or any walking key to wake them.
- **The fridge** in the kitchen: they walk up and open it. Inside are lychees; E, or a tap on the bowl, takes one. Tap the door, press Escape or walk away to close it.
- Choose the other to switch. Tap the same one again, or press Escape, to let go; after 24 seconds without a new place to go they are let go by themselves.
- **Walk them yourself** with W A S D or the arrow keys, two at once for diagonals. W is always away from you, however the view is turned. A key takes over from a click at once, and a new click takes over from the keys.
  They always walk the way they face, so a change of direction is a small curve, and they ease into and out of a walk. They slow down in front of walls, trees and furniture, and walk around flowers and each other; in a narrow place the other one steps aside, or they trade places. Nothing happens while a card is open, a text field is in use or you are in another place.
- **Through doors and up the stairs:** near one, a line says what E does there; clicking the door works from anywhere. Whoever is chosen goes first, and the other comes along if they are within five metres; indoors nobody is left behind.
  In a room the arrow keys walk while someone is chosen and look around when nobody is. The back button from upstairs, the gaming room or the kitchen walks them back; "Back to the garden" and the menu are a quick blink.
- **Without a mouse:** Tab to either of them, Enter to choose, Escape to stop and again to let go.
- With calmer motion on they never wander off or meet up by themselves; they only look around and at each other. They still walk where you send them, but doors and stairs are only a short blink.

How they look, and how each of them behaves (`NATURE`) and how often they do something together (`TOGETHER`), is in `js/character-looks.js`.
What they do alone and together is `ALONE` and `TWO` in `js/life.js`. To let them live in another room, write a list like the one in `js/life-places.js`
(what is solid, and the spots worth visiting) and give it to `createLife()`.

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
js/cottage.js       the pastel cottage from the outside, and its front door
js/house.js         the rooms inside: walls, stairs, doors, where the furniture stands, light, and where to look from
js/furniture.js     the furniture and small things in them
js/gaming-room.js   the gaming room behind the green door: its furniture, toys, screens and pictures
js/kitchen.js       the kitchen behind the rose door: cabinets, island, and the fridge with the lychees
js/arcade.js        what connects Star Hop with the monitor: its picture, keys, buttons and cards (fetched in the gaming room)
js/star-hop.js      the world of Star Hop: islands, sky, stars, camera, and whoever plays
js/star-hop-rules.js  its level and rules: platforms, stars, obstacles, how running and jumping feel
js/world.js         sky, hill, garden, trees, lights (procedural), as they look at night
js/daylight.js      turns the sky, light and lamps through Bangkok's day
js/astro.js         where the sun and moon are, and the moon's phase
js/time.js          the one source of time, time zones, and ?now=
js/props.js         table, instant camera, scrapbook, letter, bench, telescope, fireworks clearing
js/characters.js    the two little figures: modelling, joints and the drawn faces
js/character-looks.js  their settings: face, hair, clothes, accessories, colours, size, personality, where they stand
js/life.js          what they do: alone, together, and when someone chooses one
js/life-motion.js   how they move: steps, balance, arms, sitting, where they look, and how hair, skirt and bag follow. Everything in a walk reads one `stride`
js/life-faces.js    feelings, blinking and eye movement
js/life-paths.js    where they can walk, and the way there. `FEEL` is how quickly they set off, stop and turn, on a route and with the keys
js/life-places.js   what is solid in the garden and in each room, the spots worth visiting, and how every door and stair is walked through
js/doorways.js      through a door or up the stairs: the same few steps for all of them
js/walk-keys.js     which walking keys are held down, and when they count
js/fireworks.js     particle system and the five firework styles
js/memories.js      our timeline: every memory in the scrapbook
js/photos.generated.js  which imported photos and videos belong to which memory (written by the script)
scripts/sync-memories.mjs   photo and video import; convert-photo.js, read-video.js and strip-video.js help it
js/scrapbook.js     the book, page layouts, progress, photo viewer
js/lovebook.js      the clay diary itself: covers, heart, rings, page layers, ribbon, opening
js/memory-desk.js   the keepsakes on the desk around it, drawn once per window size
js/scrapbook-art.js paper drawings
js/dioramas.js      3D pop-up scenes
js/letter.js        envelope and letter
js/clocks.js        two clocks and the countdown
js/audio.js         synthesised sound
js/textures.js      procedural textures and sample photos
js/util.js          tweens, event bus, saved progress, session seam
assets/loader/      the little house on the loading screen; scripts/loader-house.html redraws it if the cottage changes
serve.mjs           tiny local server
vendor/three/       Three.js r188 (MIT)
assets/fonts/       Caveat, Cormorant Garamond, Nunito Sans, Mali (SIL Open Font License; licences alongside)
```
