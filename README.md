Live: https://autobarn-chi.vercel.app

Also on GitHub Pages: https://ltd-2005.github.io/autobarn/

# Hillside Garage

Website for Hillside Garage, a family-run auto repair and classic restoration shop at the top of Quarry Road in Wexley, Vermont. The shop, its people, address and phone number are fictional (the phone number is in the 555-01xx range kept for fiction).

An old sedan climbs a bumpy dirt road and parks in front of the headline, then drives off as you scroll while the hero dissolves into halftone dots. Below it: services (with a photo that follows the pointer), how a repair goes (a pinned sideways walk on wide screens), the shop with a rolling odometer, the restoration band with a before and after slider, reviews, booking, and a footer where the pointer leaves tyre tracks.

## Hosting

- GitHub Pages: every push to `main` builds and publishes `dist/` to the `gh-pages` branch (`.github/workflows/deploy.yml`).
- Vercel (main host): https://autobarn-chi.vercel.app . Every push to `main` deploys to production, and every PR gets a preview link. `vercel.json` also sets cache headers for photos, the car model and hashed assets. The site uses relative paths, so it works at a domain root and under `/autobarn/`.

## Run

    npm install
    npm run dev       # http://localhost:5173
    npm run build     # builds the photos, then the static site in dist/

Dev-only URL flags: `?still` shows the parked end state with no motion, `?debug` exposes `window.__hero.debugSeek(t)`, `?slow` acts as if on a slow connection, `?nosw` skips the service worker.

## Photos

Every photo frame is a slot listed in `src/photos.js`, grouped into generation batches. `docs/image-prompts.md` has one prompt per slot (`npm run prompts` rewrites it from `src/photos.js` and `scripts/prompt-data.mjs`).

1. Generate a photo from its prompt and save it in `photos/` under the file name the prompt gives, such as `5-worn-brake-rotor-and-caliper-with-the-wheel-off.jpg`. The leading number only keeps the files in order; the script ignores it, so `worn-brake-rotor-and-caliper-with-the-wheel-off.jpg` or the slot name `brakes.jpg` work too.
2. Run `npm run photos`, or just commit the file: every build runs it. It crops the photo to its frame, writes AVIF and WebP at several widths into `public/images/` (each quality chosen as the lowest that scores SSIM 0.96 or better against the original), and lists it in `src/photos.manifest.json`.

A slot without a photo shows a halftone placeholder with its number in the corner. Replacing a photo under the same name can show the old one to returning visitors for up to a day (the service worker refreshes in the background); bump `CACHE` in `public/sw.js` to force it.

## Design

- Type: Geist Mono for every title, Archivo for body text and buttons, both self-hosted in `src/fonts` (SIL Open Font License). Kinetic type uses the weight axis only (mono widths never change): hero letters thin with scroll speed and grow heavier near the pointer, the step numbers fill in as the walk-through scrolls, the footer lettering thins with speed. Highlighted words are `<strong>` (bold plus the amber ink) and arrive with the rest of their line. No italics and no blurred shadows anywhere.
- Color: cool concrete grey with one amber accent and a dark theme that follows the system setting. The page fades to night (registered colour properties, so it is a real crossfade) across the restoration band and the strip after it.
- Materials: paper grain over the whole page and a soft concrete mottle under it, a diamond tread plate behind the walk-through and ruled work-order lines behind the booking form, all baked once in `src/texture.js`. A stained shop-floor photo (slot 17) sits faintly behind the night band.
- Moving strips (`src/tapes.js`): two strips of words and photo pills that run with the scroll speed, pause off screen, and on hover make a word heavier and push its neighbours aside.
- Footer: a dusk photo drifting slowly with cursor parallax, lettering set across three offsets, a green road sign, and a roller door that lifts as you scroll down to it.
- Shape: buttons have a 7 px radius (never pills) and do not move on hover: the colour dissolves to amber, the label rolls to a second copy, and a solid offset shadow slides out behind. Photo frames have a 6 px radius; photo pills in the strips are fully rounded.
- The native scrollbar is hidden and `src/scrollbar.js` draws one that is always there (thumb is a strip of tyre tread, draggable, click the track to jump), so the page width never changes when sections pin, open or close.

## How the hero works

- `src/terrain.js` is one analytic height function used by the ground mesh, the simulation and the grass and stone scatter, so the wheels always sit on what you see.
- `src/vehicle.js` scripts the path and speed but simulates the rest at 240 Hz: each wheel follows the ground, four spring-dampers carry the body in heave, pitch and roll, with bump stops, braking dive and cornering roll.
- `src/framing.js` holds the camera framing without three.js, so the headline can be placed where the parked car's roofline crosses it, on any screen shape, before the 3D loads.
- `src/scene.js` is the three.js scene (lazy-loaded). The camera drifts a little with the pointer. The render loop stops once the car has settled, when the hero is scrolled away or fully dissolved, and when the tab is hidden.
- Fallbacks: reduced motion shows the car already parked and no scroll effects; no WebGL or a failed model download (retried twice) shows `public/poster.webp`.

## Speed

- One clock: GSAP's ticker drives Lenis, ScrollTrigger and the pointer effects; no scroll listeners read layout.
- Lenis runs first in each tick, before any tween writes styles, so a frame recalculates style about once (it was about twice). The custom scrollbar takes Lenis' position instead of reading `scrollY`. The moving strips, the reviews marquee and the footer lettering do no work while off screen.
- The hill, mountain ranges, forests and ground textures are computed in a worker (`src/world-data.js`, `src/world.worker.js`), so the headline keeps animating while the 3D scene builds. Shaders compile with `compileAsync` and textures upload one per task.
- The concrete mottle and the halftone photo placeholders are drawn in a second worker (`src/bake.worker.js`, OffscreenCanvas), with an on-page fallback.
- The parked car's resting position is stored in `src/framing.js` instead of simulated before the first paint; `scripts/check-rest.mjs` re-checks it before every build.
- `src/env.js` has the shared flags: `lowPower` (touch, 4 or fewer cores, 4 GB or less memory, Save-Data) lowers the 3D resolution, shadows, antialiasing and grass; `slowNet` loads 1x photos.
- Photos on screen load first at high priority and the rest are held until they are in, then load nearest first. `public/sw.js` serves photos and the car model from a local cache on repeat visits.
- The car model is packed with meshopt (`scripts/pack-car.mjs`).
- QA: `scripts/trace.mjs` (main-thread time by type and the hottest functions, during load or a wheel scroll, CPU slowed 4x), `scripts/jank.mjs` (slow frames per section), `scripts/perf.mjs` (frame times while scrolling with the CPU slowed 4x), `scripts/check-modes.mjs` (overflow at phone widths, reduced motion, console errors), `scripts/page-shots.mjs` (screenshots). They use Playwright; set `CHROME_PATH` if its own browser is not installed.

## Sound

`src/sound.js` makes every sound with Web Audio, so there are no audio files to download. Browsers block sound until the visitor first clicks, taps or presses a key, so nothing plays before that. After that you hear:

- a ratchet tick when the mouse moves over a button or link, and a softer one over cards and photos;
- a wrench clunk on every click, and a whoosh on menu jumps;
- an engine that follows the car in the hero;
- one shop sound as each section arrives: an air wrench, a service bell, a door bell, panel beating, a horn, the ignition and the roller door.

The switch in the top bar mutes everything and the choice is remembered. Visitors who ask for reduced motion start muted. Add `?debug` to the address to log which sounds play in `window.__snd`.

## Car model

`public/models/car.glb` is made from the supplied `old_rusty_car_2.glb`:

    node scripts/prep-car.mjs path/to/old_rusty_car_2.glb public/models/car.glb
    node scripts/pack-car.mjs public/models/car.glb public/models/car.glb

License: "Old Rusty Car 2" by Renafox on Sketchfab is CC BY-NC 4.0 (non-commercial). A business website is commercial use, so get a commercial license from the author or swap in another model before launch. The footer credit meets the attribution term meanwhile.

## Foliage models

`public/models/foliage.glb` (0.8 MB) packs the plants used along the hero verges from three downloads (38 MB together): ferns, grass clumps and small flowers (the file also holds two dry bushes, unused since the hills went all green). The palms in the Florida set are left out.

    node scripts/pack-foliage.mjs path/to/some_foliage.glb path/to/florida_foliage.glb path/to/stylized_foliage.glb

All three are CC BY 4.0, which allows commercial use with credit (given in the footer): "Some Foliage" and "Stylized Foliage" by soidev, "Florida Foliage" by Kenny Maguire Studio, all on Sketchfab.

## Booking form

The form posts to the URL in its `data-endpoint` attribute (for example a Formspree or Basin form URL). It is empty for now, so the form asks visitors to phone instead.
