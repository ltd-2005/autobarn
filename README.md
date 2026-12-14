# Autobarn

Website for Autobarn, an auto repair and restoration shop: a 3D hero followed by services, process, the shop, classic restoration and a booking form.

Live: https://ltd-2005.github.io/autobarn/ (every push to `main` rebuilds and publishes `dist/` to the `gh-pages` branch).

## Hero section

The headline comes in first, then an old sedan climbs a bumpy dirt road over a hill and parks in
front of the headline. The hero is pinned for a while as you scroll, and the car pulls off its mark
and drives past the camera (scrolling back up reverses it onto its mark).

### Run

    npm install
    npm run dev       # http://localhost:5173
    npm run build     # static site in dist/

QA scripts in `scripts/` (screenshots, poster) use Playwright; set `CHROME_PATH` if its own browser is not installed.

Dev-only URL flags: `?still` shows the parked end state, `?debug` exposes `window.__hero.debugSeek(t)`.

### How it works

- `src/terrain.js` is one analytic height function used by the ground mesh, the simulation and
  the grass and stone scatter, so the wheels always sit on what you see.
- `src/vehicle.js` scripts the path and speed (it must stop on its mark) but simulates the rest at
  240 Hz: each wheel follows the ground, four spring-dampers carry the body in heave, pitch and roll,
  with bump stops, braking dive and cornering roll. Wheels spin from distance travelled
  (`ds / r`) and the fronts steer from the road's curvature.
- `src/framing.js` holds the camera framing without three.js, so the page places the headline
  so the parked car's roofline crosses its last line on any screen shape, before the 3D loads.
- `src/scene.js` is the three.js scene (lazy-loaded): terrain, dust from the rear wheels, a contact
  shadow that follows the ground, and a render loop that stops once the car has settled and pauses
  when the hero is scrolled away.
- Fallbacks: `prefers-reduced-motion` shows the car already parked with no motion; no WebGL or a
  failed load shows `public/poster.webp`.

### Car model

`public/models/car.glb` is made from the supplied `old_rusty_car_2.glb` by `scripts/prep-car.mjs`
(drops the baked shadow plane, splits the four wheels into their own nodes at the hubs, converts to
metres, WebP textures: 7.7 MB to 0.75 MB). Re-run it if the source model changes:

    node scripts/prep-car.mjs path/to/old_rusty_car_2.glb public/models/car.glb

License: "Old Rusty Car 2" by Renafox on Sketchfab is CC BY-NC 4.0 (non-commercial). A business
website is commercial use, so get a commercial license from the author or swap in another model
before launch. The credit line in the hero is there to meet the attribution term meanwhile.

### Placeholder copy

The shop name "Hillside Garage", the headline and the intro text are placeholders.

## Page motion

- Smooth scroll with Lenis; scroll-linked reveals with GSAP ScrollTrigger (`src/main.js`).
- Section stills in `public/img` are studio renders of the same car model: `npm run dev`, then
  `CHROME_PATH=... node scripts/renders.mjs`.
- The booking form posts to the URL in its `data-endpoint` attribute (e.g. a Formspree or
  Basin form URL). It is empty for now, so the form asks visitors to phone instead.
