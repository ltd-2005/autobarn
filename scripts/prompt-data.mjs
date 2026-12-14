// What each photo shows. Numbers, file names, shapes and crops come from src/photos.js.
export const SCENES = {
  'shop-exterior': {
    scene: 'A small family-run auto repair garage at the top of a gravel road on a wooded hill in rural Vermont, at first light in late September. A white clapboard building with three roll-up bay doors, the middle door half open with warm light inside, a faded hand-painted sign board above the doors with no readable lettering, a gravel lot with puddles, two customer cars parked at odd angles (a muddy 2010s Subaru wagon and an older pickup), a stack of used tires by the corner, maples just starting to turn orange behind, thin mist in the valley below.',
    composition: 'Shoot from low on the road, off to the left of the building, so the garage sits in the right two thirds of the frame at an angle with the road curving into the frame from the bottom left; the bay doors are not centred and the roofline runs at a slant.',
    light: 'Cool blue dawn sky with the first warm sun catching the top of the trees and the side wall.',
  },
  'road-dusk': {
    scene: 'A two-lane country road with worn yellow center lines winding down a wooded Vermont hill at dusk, seen from near the top. A single car far down the road with its red tail lights on, a dented guardrail on one side, a leaning mailbox on a post, bare branches mixed with late autumn leaves.',
    composition: 'Wide and calm, made to sit behind big footer lettering: the road enters at the lower right and bends away to the left, off-centre; horizon in the upper third and tilted slightly by the slope; the car is small and placed right of centre. Keep the left half and the lower third quiet and dark (trees, verge, tarmac) with no bright detail, because text covers them. The site darkens the photo and drifts slowly across it, so leave about 10% of spare picture on every side.',
    light: 'Deep blue dusk with a last orange band on the horizon, tail lights as the only warm points.',
  },
  'bay-lift': {
    scene: 'Inside a working three-bay repair shop: a silver mid-2010s sedan raised on a blue two-post lift, one mechanic in a navy work shirt and grey work pants standing underneath, seen from behind and slightly to the side with arms raised toward the exhaust, face not visible. Red rolling tool chest, coiled air hose on the grey epoxy floor, an oil drain caddy, a shop rag over the chest, daylight from an open bay door on the right.',
    composition: 'Camera at waist height from the back left corner of the bay, the car and lift take the right side at an angle, the mechanic is right of centre and turned away; nothing lines up straight on.',
    light: 'Cool overhead LED tubes mixed with soft daylight from the open door.',
  },
  'engine-bay': {
    scene: 'Close view of an open engine bay of a 2010s four-cylinder car during a timing belt job: timing cover removed, a new belt still in its packaging resting on the fender cover, a socket wrench and a few bolts in a magnetic tray, a little grime on the valve cover.',
    composition: 'Look down at a steep angle from the driver side corner, the engine sits low and to the left, fender cover and tools spill into the lower right; tray slightly crooked.',
    light: 'Bright white work light from one side, hard shadows inside the bay.',
  },
  brakes: {
    scene: 'A car hub with the wheel removed: a scored, rust-ringed brake rotor and a dusty caliper on the hub, lug studs visible, the old brake pad lying on a rag beside a new boxed pad set on the shop floor.',
    composition: 'Low camera from the outside of the wheel arch at three-quarter angle, rotor right of centre and cut by the frame edge, the pads and rag in the lower left foreground.',
    light: 'Mixed shop light with a cool highlight across the rotor face showing the grooves.',
  },
  'oil-change': {
    scene: 'Under a car on a lift: two gloved hands (black nitrile gloves, one sleeve of a navy work shirt visible to the forearm) loosening a drain plug while dark used oil pours into a yellow drain pan. No face or head in the frame.',
    composition: 'Close, from below and to the side, the stream of oil crossing the frame diagonally, hands in the upper left third, pan in the lower right corner cut by the edge.',
    light: 'One work light from below left, warm reflections in the oil.',
  },
  electrics: {
    scene: 'A digital multimeter with its red and black probes touching a corroded car battery terminal with green-white crust, in an engine bay of an older pickup. The meter rests on the fender cover, its screen angled away and unreadable.',
    composition: 'Close and slightly from above at an angle, battery left of centre, probe leads curving across to the meter at the frame edge.',
    light: 'Cool shop light, shallow depth of field with the terminal sharp.',
  },
  diagnostics: {
    scene: 'A handheld automotive scan tool plugged by its cable into the diagnostic port under the dashboard of a 2010s car, driver door open, worn floor mat and a crumpled receipt on the floor. The scan tool screen is angled away and not readable.',
    composition: 'From outside the open driver door, low, looking up under the dash; the tool hangs right of centre, the steering column cuts the upper left corner.',
    light: 'Dim cabin with daylight spilling in from the door and the warm glow of dashboard warning lights.',
  },
  'floor-texture': {
    scene: 'Close top-down view of a worn concrete workshop floor: grey epoxy paint worn through to bare concrete in patches, old oil stains of different sizes, a faint tyre mark, a hairline crack, a few flecks of dried yellow line paint and grit. Nothing else in frame: no tools, no feet, no drain.',
    composition: 'Straight down but very slightly skewed, with the stains and the crack spread unevenly so no part repeats or mirrors another; the darkest stain sits low and to the left.',
    light: 'Flat, even overhead LED light with no hot spot, so it works as a seamless background texture.',
  },
  'tool-wall': {
    scene: 'A pegboard wall in a repair shop with well used hand tools: combination wrenches in a slightly uneven row, screwdrivers, pliers, a torque wrench, outline marks of tools that are missing because they are in use, a grease smear, an old wall calendar with no readable text half out of frame.',
    composition: 'At an angle along the wall rather than square on, so the rows recede to the right; a few tools hang crooked.',
    light: 'Raking light from a window on the left picking out the wear on the handles.',
  },
  'resto-before': {
    scene: 'The rear quarter of a 1960s American four-door sedan in a barn-like restoration bay before work starts: heavy surface rust, bubbling paint, a rusted-through hole above the wheel arch, a dull chrome tail light bezel, flat tire, dust on the trunk lid.',
    composition: 'Rear three-quarter view from the left at hip height, the tail light right of centre, the wheel arch lower left, the car runs out of the frame. The after photo uses exactly this viewpoint.',
    light: 'Warm soft light from one tall window on the right, plywood walls behind.',
  },
  'resto-after': {
    scene: 'The same rear quarter of the same 1960s sedan after restoration, in the same bay: smooth fresh paint in a deep sea-green, re-chromed tail light bezel, new whitewall tire, the patch above the arch invisible.',
    composition: 'Exactly the same viewpoint, lens and framing as the before photo: rear three-quarter from the left at hip height, tail light right of centre.',
    light: 'The same warm window light from the right, a soft reflection of the window in the new paint.',
  },
  welding: {
    scene: 'A restoration welder in a leather jacket and welding helmet, seen from the side at a distance so no face is visible behind the dark helmet, MIG-welding a new patch panel into the rocker of an old car; bright sparks, clamps holding the panel.',
    composition: 'Side view from low and slightly behind the welder, who is in the left third; sparks spray toward the lower right; the car body runs out of frame.',
    light: 'The weld arc as the brightest point, cool fill from the shop, warm glow on the jacket.',
  },
  'bare-metal': {
    scene: 'A car door from a 1960s sedan stripped to bare grey steel on a stand, with patches of grey and red-brown primer, sanding marks swirling across it, masking tape on the window frame, a sanding block on the stand.',
    composition: 'Angled view across the door from its hinge end, the door fills the right side diagonally, background soft.',
    light: 'Window light from the left raking across the surface to show the sanding swirls.',
  },
  'rust-cut': {
    scene: 'A rotten, rust-holed floor pan section cut out of an old car resting on a steel workbench, rough cut edges, flakes of rust around it, an angle grinder and a tape measure beside it.',
    composition: 'From above at an angle, the panel tilted and left of centre, grinder in the lower right corner partly out of frame.',
    light: 'Warm window light with soft shadows.',
  },
  'office-counter': {
    scene: 'The small front office of a country garage: a worn wooden counter, a key board on the wall behind with customer keys on paper tags and colored rings, a coffee mug, a clipboard with blank work orders, a small potted plant, a window to the gravel lot.',
    composition: 'From the customer side at an angle, counter edge running diagonally from the lower left, key board right of centre and partly cut by the frame.',
    light: 'Soft morning light from the window, warm desk lamp.',
  },
  'old-parts-trunk': {
    scene: 'The open trunk of a customer car parked in a gravel lot: a clear plastic bag holding worn brake pads and an old oil filter, tied with a paper tag (no readable writing), resting on the trunk carpet beside a reusable grocery bag and an ice scraper.',
    composition: 'Looking down into the trunk from the side, the bag right of centre and slightly tilted, the trunk lip crossing the top left corner.',
    light: 'Soft morning daylight, a little shade inside the trunk.',
  },
};

export const STYLE = 'Realistic documentary photograph, shot on a full-frame camera with a 35 mm lens, natural color, true-to-life textures with real wear, dirt and fingerprints, slight film grain, no retouching look.';
export const AVOID = 'faces, eyes, people facing the camera, blurred or hidden faces, portraits, readable text, logos, brand names, license plates with characters, watermarks, signatures, generator logos or sparkles in a corner, borders, frames, white edges, rounded corners, drop shadows, letterbox bars, vignette boxes, a photo of a printed or framed picture, mirrored halves, centred subjects, matching pairs, tidy rows, one-point straight-on views, a catalogue-perfect or CGI look, plastic skin, over-sharpened HDR, extra fingers, warped tools, melted metal shapes';
