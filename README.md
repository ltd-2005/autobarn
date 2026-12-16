# Hillside Garage

Live: https://ltd-2005.github.io/hillside-garage/

Website for Hillside Garage, a family-run auto repair and classic restoration shop at the top of Quarry Road in Wexley, Vermont. The shop, its people, address and phone number are fictional (the phone number is in the 555-01xx range kept for fiction).

An old sedan drives into a dim underground concrete garage, parks on a turntable lift in the middle of the floor and is turned to face the camera. Scrolling sinks the platform into its pit, taking the car down, while the hero dissolves into halftone dots. Below it: services (with a photo that follows the pointer), how a repair goes (a pinned sideways walk on wide screens, one photo per step), the shop with a rolling odometer, the restoration band with a before and after slider and a nine-stage "from the barn to the road" story, reviews with each customer's car, booking, and a footer where the same lift rises back out of the pit with the car restored to factory new, and the pointer leaves tyre tracks.

## Hosting

GitHub Pages at https://ltd-2005.github.io/hillside-garage/ . Every push to `main` builds and publishes `dist/` to the `gh-pages` branch (`.github/workflows/deploy.yml`). The site uses relative paths (`base: './'`), so it works under `/hillside-garage/` and at a domain root.

## Run

    npm install
    npm run dev       # http://localhost:5173
    npm run build     # builds the photos, then the static site in dist/

Dev-only URL flags: `?still` shows the parked end state with no motion, `?debug` exposes `window.__hero.debugSeek(t, lift)` (`scripts/shots.mjs 1440 900 8,8:0.5 name` saves frames), `?slow` acts as if on a slow connection, `?nosw` skips the service worker.

## Photos

The site uses exactly 50 photos. Every photo frame is a slot listed in `src/photos.js`, grouped into nine generation batches. `docs/image-prompts.md` has one complete, self-contained prompt per slot (`npm run prompts` rewrites it from `src/photos.js` and `scripts/prompt-data.mjs`).

1. Generate a photo from its prompt and save it in `photos/` under the file name the prompt gives, such as `17-worn-brake-rotor-and-caliper-with-the-wheel-off.jpg`. The leading number only keeps the files in order; the script ignores it, so `worn-brake-rotor-and-caliper-with-the-wheel-off.jpg` or the slot name `brakes.jpg` work too.
2. Run `npm run photos`, or just commit the file: every build runs it. It crops the photo to its frame, writes AVIF and WebP at several widths into `public/images/` (each quality chosen as the lowest that scores SSIM 0.96 or better against the original), and lists it in `src/photos.manifest.json`.

A slot without a photo shows a halftone placeholder with its number in the corner. Replacing a photo under the same name can show the old one to returning visitors for up to a day (the service worker refreshes in the background); bump `CACHE` in `public/sw.js` to force it.

## Design

- Type: Geist Mono for every title, Archivo for body text and buttons, both self-hosted in `src/fonts` (SIL Open Font License). Kinetic type uses the weight axis only (mono widths never change): hero letters thin with scroll speed and grow heavier near the pointer, the step numbers fill in as the walk-through scrolls, the footer lettering thins with speed. Highlighted words are `<strong>` (bold plus the amber ink) and arrive with the rest of their line. No italics and no blurred shadows anywhere.
- Color: cool concrete grey with one amber accent and a dark theme that follows the system setting. The page fades to night (registered colour properties, so it is a real crossfade) across the restoration band and the strip after it.
- Materials: paper grain over the whole page and a soft concrete mottle under it, a diamond tread plate behind the walk-through and ruled work-order lines behind the booking form, all baked once in `src/texture.js`. A stained shop-floor photo (photo 50) sits faintly behind the night band.
- Moving strips (`src/tapes.js`): two strips of words and photo pills that run with the scroll speed, pause off screen, and on hover make a word heavier and push its neighbours aside.
- Footer: the hero's garage again in reverse. As the footer scrolls up, the platform rises out of the pit and turns, carrying the same car restored to factory new (glossy red and cream paint under a clear coat, mirror chrome, clean glass). It is a second instance of `src/scene.js` (`footer: true`), built only once the footer is within a screen and a half. Lettering is set across three offsets with a green road sign.
- Shape: buttons have a 7 px radius (never pills) and do not move on hover: the colour dissolves to amber, the label rolls to a second copy, and a solid offset shadow slides out behind. Photo frames have a 6 px radius; photo pills in the strips are fully rounded.
- The native scrollbar is hidden and `src/scrollbar.js` draws one that is always there (thumb is a strip of tyre tread, draggable, click the track to jump), so the page width never changes when sections pin, open or close.

## How the hero works

- The room (`src/scene.js`): an interlocking-paver floor with white bay lines and a round pit, cast concrete walls with a blue-grey base band, a column with red and white and black and yellow wraps, ceiling beams, wall lamps and ceiling tubes. The textures are computed in a worker (`src/garage-pixels.js`, `src/garage.worker.js`) and uploaded as raw pixels, no image decode.
- Lighting: one warm shadowed spot over the platform, a dim hemisphere, and the lamps as a cheap analytic term (`fixtureLight` in `src/scene.js`): each wall lamp throws a cone of light down its own wall and lights the rest like a point light. A CSS vignette darkens the corners. Only the car and the platform steel get studio reflections.
- `src/drive.js` scripts the drive-in (rolls in from the right, brakes to a stop on the platform centre, the platform then turns the car to a three-quarter view) and simulates body pitch on springs at 240 Hz, so it dives under braking and rocks back.
- `src/framing.js` holds the camera framing without three.js, so the headline can be hung on the wall just above the parked car's roof on any screen shape before the 3D loads (it shrinks to fit when the screen is short). As the platform sinks, the camera cranes up and tilts down into the pit.
- The platform only starts down once the car is parked on it, and follows the scroll both ways. The render loop stops once everything has settled, when the hero is scrolled away or fully dissolved, and when the tab is hidden.
- Fallbacks: reduced motion shows the car already parked and turned with no scroll effects; no WebGL or a failed model download (retried twice) shows `public/poster.webp` (`scripts/poster.mjs`).

## Speed

- One clock: GSAP's ticker drives Lenis, ScrollTrigger and the pointer effects; no scroll listeners read layout.
- Lenis runs first in each tick, before any tween writes styles, so a frame recalculates style about once (it was about twice). The custom scrollbar takes Lenis' position instead of reading `scrollY`. The moving strips, the reviews marquee and the footer lettering do no work while off screen.
- The garage textures are computed in a worker (`src/garage-pixels.js`, `src/garage.worker.js`), so the headline keeps animating while the 3D scene builds. Shaders compile with `compileAsync` and textures upload one per task. The whole room and car are about 7,000 triangles in some 30 draw calls (the hill scene was about 950,000).
- The concrete mottle and the halftone photo placeholders are drawn in a second worker (`src/bake.worker.js`, OffscreenCanvas), with an on-page fallback.
- `src/env.js` has the shared flags: `lowPower` (touch, 4 or fewer cores, 4 GB or less memory, Save-Data) lowers the 3D resolution, shadow map, antialiasing and texture sizes; `slowNet` loads 1x photos.
- Photos on screen load first at high priority and the rest are held until they are in, then load nearest first. `public/sw.js` serves photos and the car model from a local cache on repeat visits.
- The car model is packed with meshopt (`scripts/pack-car.mjs`).
- QA: `scripts/trace.mjs` (main-thread time by type and the hottest functions, during load or a wheel scroll, CPU slowed 4x), `scripts/jank.mjs` (slow frames per section), `scripts/perf.mjs` (frame times while scrolling with the CPU slowed 4x), `scripts/check-modes.mjs` (overflow at phone widths, reduced motion, console errors), `scripts/page-shots.mjs` (screenshots). They use Playwright; set `CHROME_PATH` if its own browser is not installed.

## Sound

`src/sound.js` makes every sound with Web Audio, so there are no audio files to download. Browsers block sound until the visitor first clicks, taps or presses a key, so nothing plays before that. After that you hear:

- a ratchet tick when the mouse moves over a button or link, and a softer one over cards and photos;
- a wrench clunk on every click, and a whoosh on menu jumps;
- a motor hum that follows the scroll while the lift platform moves in the hero;
- one shop sound as each section arrives: an air wrench, a service bell, a door bell, panel beating, a horn, the ignition and the lift's hydraulic pump.

The switch in the top bar mutes everything and the choice is remembered. Visitors who ask for reduced motion start muted. Add `?debug` to the address to log which sounds play in `window.__snd`.

## Car model

`public/models/car.glb` is made from the supplied `old_rusty_car_2.glb`:

    node scripts/prep-car.mjs path/to/old_rusty_car_2.glb public/models/car.glb
    node scripts/pack-car.mjs public/models/car.glb public/models/car.glb

License: "Old Rusty Car 2" by Renafox on Sketchfab is CC BY-NC 4.0 (non-commercial). A business website is commercial use, so get a commercial license from the author or swap in another model before launch. The footer credit meets the attribution term meanwhile.

## Factory-new car

The footer's car is the same model with its texture atlas repainted by `scripts/make-new-car.mjs`, which writes `public/models/car-new.webp` (colour), `car-new-mr.webp` (clear coat, roughness, metalness) and `car-new-n.webp` (normals). It sorts every texel into chrome, glass, rubber, gaps and paint from the original metal and roughness maps, closes small holes so rust spots don't survive, and paints the body red with a cream roof (the roof and side-panel rectangles in the script are specific to this model's atlas). Rerun it after changing the car model:

    node scripts/make-new-car.mjs

## Quality levels

`scripts/make-lite.mjs` makes two lighter copies of the car and its repaint: `-lite` (1024 textures) for phones and other low-power devices, and `-mid` (1536 textures) for laptops and desktops. Rerun it after `pack-car.mjs` or `make-new-car.mjs`. `src/scene.js` QUALITY has four levels: 0 minimal, 1 phones, 2 the laptop/desktop default (pixel ratio up to 1.75, 1536 shadow map, 20 depth-of-field taps) and 3 the full look (pixel ratio 2, 2048 shadows, 24 taps, full car), which loads only with `?quality=3`. Slow frames step the level down for the visit.

## Booking form

The form posts to the URL in its `data-endpoint` attribute (for example a Formspree or Basin form URL). It is empty for now, so the form asks visitors to phone instead.
