// What each photo shows. Numbers, file names, shapes, crops and batches come from src/photos.js.
// Every prompt in docs/image-prompts.md is written out in full from these parts, so each one works on its own.
// cam: lens, aperture, shutter, ISO and camera position, so the generator renders a real exposure.
export const SCENES = {
  // ---------- Batch: outside the shop in autumn ----------
  'shop-exterior': {
    scene: 'A small family-run auto repair garage at the top of a gravel road on a wooded hill in rural Vermont, at first light in late September. A white clapboard building with grey-green trim and three roll-up bay doors, the middle door half open with warm light inside, a faded hand-painted sign board above the doors with no readable lettering, a puddled gravel lot, two customer cars parked at odd angles (a muddy 2010s station wagon and an older pickup), a stack of used tires by the corner, a propane tank, maples just starting to turn orange behind, thin mist in the valley below.',
    composition: 'Shoot from low on the road, off to the left of the building, so the garage sits in the right two thirds of the frame at an angle with the road curving in from the bottom left; the bay doors are not centred and the roofline runs at a slant.',
    light: 'Cool blue dawn sky with the first warm sun catching the treetops and the side wall; the half-open door glows amber.',
    cam: '35 mm prime at f/8, 1/60 s, ISO 400, tripod at knee height',
  },
  'gravel-lot': {
    scene: 'The gravel lot beside the same white clapboard garage at midday: three customer cars waiting, parked at careless angles (a small red hatchback, a grey pickup with a ladder rack, a silver sedan with one wheel in a puddle), tire ruts and puddles reflecting the sky, a few fallen maple leaves stuck to wet gravel, the corner of the building and one open bay door at the edge of frame.',
    composition: 'From standing height near the lot entrance, looking across the cars at a slant; the red hatchback is the boldest shape and sits just left of centre in the middle band; the building edge cuts the right side.',
    light: 'Bright overcast autumn light with a little sun breaking through, soft shadows under the cars.',
    cam: '28 mm at f/5.6, 1/250 s, ISO 200, eye level',
  },
  'quarry-turnoff': {
    scene: 'Where the gravel drive to the garage turns off a quiet paved country road: a dented black mailbox on a leaning cedar post with no readable numbers, a strip of tall dry grass and goldenrod, the gravel drive climbing away uphill between maples in orange and yellow, the white garage just visible at the top through the trees, a few leaves on the tarmac.',
    composition: 'From the opposite verge of the road, low, so the mailbox stands in the lower left third and the drive leads diagonally up to the right; the garage is small, high and right of centre.',
    light: 'Soft late-morning sun through thin cloud, warm leaves against a pale sky.',
    cam: '50 mm at f/5.6, 1/320 s, ISO 200, crouched at hip height',
  },
  'key-drop': {
    scene: 'The front office door of the garage after closing: an old painted wooden door in grey-green with chipped paint, a worn brass key drop slot with its flap pushed in by a small manila key envelope half posted (no writing visible), a car key on a plain ring hanging out of it, a weathered door frame and a brass knob at the frame edge.',
    composition: 'Close and at an angle from the left, the slot and envelope sit right of centre and a little high; the door edge runs diagonally out of the frame.',
    light: 'Early evening, the last daylight from the side mixing with a warm bulb over the door, soft shadows in the paint chips.',
    cam: '50 mm at f/2.8, 1/125 s, ISO 1600, hand-held at chest height',
  },
  'old-parts-trunk': {
    scene: 'The open trunk of a customer car parked in the gravel lot: a clear plastic bag holding worn brake pads and an old oil filter, tied with a blank manila tag, resting on the grey trunk carpet beside a reusable grocery bag and an ice scraper.',
    composition: 'Looking down into the trunk from the side, the bag right of centre and slightly tilted, the trunk lip crossing the top left corner.',
    light: 'Soft morning daylight, a little shade inside the trunk.',
    cam: '35 mm at f/4, 1/200 s, ISO 400, standing, looking down',
  },
  'step-home': {
    scene: 'A freshly repaired small blue hatchback rolling slowly out of an open roll-up bay door into the autumn daylight, seen from inside the bay; no driver visible through the rear glass because of the reflection; the grey epoxy floor with a wet patch from washing, a red tool chest at the edge, the gravel lot and maples bright outside.',
    composition: 'From inside the bay behind and to the left of the car, the car right of centre and heading out of the frame to the right; the door opening is off-centre and cut by the top edge.',
    light: 'Dim cool bay against bright outside daylight, the car silhouetted with a rim of light on its roof.',
    cam: '28 mm at f/5.6, 1/250 s, ISO 800, waist height',
  },
  // ---------- Batch: a snowy morning ----------
  'snow-morning': {
    scene: 'The garage on a snowy morning, seen from inside: two of the three roll-up doors open onto the gravel lot under fresh snow, plough tracks, a pickup with snow on its roof and hood waiting outside with headlights on, snowflakes in the air, wet slush tracked in on the grey floor, a snow shovel leaning on the door frame.',
    composition: 'From deep inside the bay, the open door is the bold bright shape in the middle band, slightly left of centre; the frame and a tool chest cut the right edge.',
    light: 'Cold blue daylight outside, warm bay light inside, two headlights glowing.',
    cam: '35 mm at f/4, 1/160 s, ISO 1600, eye level',
  },
  'jump-leads': {
    scene: 'A cold engine bay on a winter morning: red and black jumper cable clamps biting on the terminals of a car battery, frost on the edge of the hood, cable runs leading out of frame, a little snow melt on the plastic cover.',
    composition: 'Close, slightly from above at an angle, the two clamps sit in the middle band a little right of centre, cables curving away to the lower left.',
    light: 'Flat cold daylight with a warm glint from a work light on the clamps.',
    cam: '50 mm at f/4, 1/200 s, ISO 800, leaning over the fender',
  },
  // ---------- Batch: customers' cars in the lot ----------
  'review-outback': {
    scene: 'A dark green 2015 Subaru Outback station wagon (no readable badges or plates) parked alone in the gravel lot, mud sprayed up its sills, a roof rack with a kayak cradle, a dog nose print on the rear window.',
    composition: 'Front three-quarter view from the left, the car slightly right of centre with its nose turned away; the white clapboard wall runs at a slant behind.',
    light: 'Soft overcast autumn light, gentle reflections in the paint.',
    cam: '50 mm at f/5.6, 1/250 s, ISO 200, hip height',
  },
  'review-ranger': {
    scene: 'A faded red 1998 Ford Ranger compact pickup (no readable badges or plates) parked alone in the gravel lot, a dented tailgate, a toolbox in the bed, sun-chalked paint and a slightly mismatched replacement fender.',
    composition: 'Rear three-quarter view from the right, the truck left of centre, bed and tailgate nearest; the clapboard wall at a slant behind.',
    light: 'The same soft overcast autumn light.',
    cam: '50 mm at f/5.6, 1/250 s, ISO 200, hip height',
  },
  'review-valiant': {
    scene: 'A pale blue 1964 Plymouth Valiant compact sedan (no readable badges or plates) parked alone in the gravel lot, running again after years in a barn: original paint with patina and small rust freckles, clean glass, fresh whitewall tires, a little hay still caught in the grille.',
    composition: 'Front three-quarter view from the right at a low angle, the car right of centre, headlight nearest; the clapboard wall at a slant behind.',
    light: 'The same soft overcast autumn light, soft highlights on the chrome.',
    cam: '50 mm at f/5.6, 1/250 s, ISO 200, knee height',
  },
  'review-fit': {
    scene: 'A small silver 2011 Honda Fit hatchback (no readable badges or plates) parked alone in the gravel lot, a black roof box, a few stone chips on the bonnet, a parking permit hanger with no readable text.',
    composition: 'Side three-quarter view from the left rear, the car left of centre and angled away; the clapboard wall at a slant behind.',
    light: 'The same soft overcast autumn light.',
    cam: '50 mm at f/5.6, 1/250 s, ISO 200, hip height',
  },
  'review-rav4': {
    scene: 'A grey 2019 Toyota RAV4 compact SUV (no readable badges or plates) parked alone in the gravel lot after a brake job, front wheels turned slightly, clean new brake rotors visible through the spokes, a little road salt on the lower doors.',
    composition: 'Front three-quarter view from the left, low, the car right of centre with the front wheel nearest; the clapboard wall at a slant behind.',
    light: 'The same soft overcast autumn light.',
    cam: '50 mm at f/5.6, 1/250 s, ISO 200, knee height',
  },
  'review-wrangler': {
    scene: 'A dark green 2006 Jeep Wrangler with a faded black canvas soft top (no readable badges or plates) parked alone in the gravel lot, mud on the tires, a spare wheel on the tailgate, one door hinge with a rust stain.',
    composition: 'Rear three-quarter view from the left, the vehicle left of centre with the spare wheel nearest; the clapboard wall at a slant behind.',
    light: 'The same soft overcast autumn light.',
    cam: '50 mm at f/5.6, 1/250 s, ISO 200, hip height',
  },
  // ---------- Batch: inside the bays ----------
  'bay-lift': {
    scene: 'Inside a working three-bay repair shop: a silver mid-2010s sedan raised on a blue two-post lift, one mechanic in a navy work shirt and grey work pants standing underneath, seen from behind and slightly to the side with arms raised toward the exhaust, face not visible. Red rolling tool chest, coiled yellow air hose on the grey epoxy floor, an oil drain caddy, a shop rag over the chest, daylight from an open bay door on the right.',
    composition: 'Camera at waist height from the back left corner of the bay, the car and lift take the right side at an angle, the mechanic is right of centre and turned away; nothing lines up straight on.',
    light: 'Cool overhead LED tubes mixed with soft daylight from the open door.',
    cam: '28 mm at f/4, 1/100 s, ISO 1250, waist height',
  },
  'engine-bay': {
    scene: 'Close view of an open engine bay of a 2010s four-cylinder car during a timing belt job: timing cover removed, a new belt still in its packaging resting on a black fender cover, a socket wrench and a few bolts in a magnetic tray, a little grime on the valve cover.',
    composition: 'Look down at a steep angle from the driver side corner, the engine sits low and to the left, fender cover and tools spill into the lower right; tray slightly crooked.',
    light: 'Bright white work light from one side, hard shadows inside the bay.',
    cam: '35 mm at f/5.6, 1/125 s, ISO 800, standing over the fender',
  },
  brakes: {
    scene: 'A car hub with the wheel removed: a scored, rust-ringed brake rotor and a dusty caliper on the hub, lug studs visible, the old brake pad lying on a rag beside a new boxed pad set with a plain box on the shop floor.',
    composition: 'Low camera from the outside of the wheel arch at three-quarter angle, rotor in the middle band just right of centre, the pads and rag in the lower left foreground.',
    light: 'Mixed shop light with a cool highlight across the rotor face showing the grooves.',
    cam: '50 mm at f/4, 1/125 s, ISO 800, crouched at hub height',
  },
  'oil-change': {
    scene: 'Under a car on a lift: two gloved hands (black nitrile gloves, one sleeve of a navy work shirt visible to the forearm) loosening a drain plug while dark used oil pours into a yellow drain pan. No face or head in the frame.',
    composition: 'Close, from below and to the side, the stream of oil crossing the frame diagonally, hands in the upper left third, pan in the lower right corner cut by the edge.',
    light: 'One work light from below left, warm reflections in the oil.',
    cam: '35 mm at f/2.8, 1/250 s, ISO 1600, from below the car',
  },
  electrics: {
    scene: 'A digital multimeter with its red and black probes touching a corroded car battery terminal with green-white crust, in an engine bay of an older pickup. The meter rests on the fender cover, its screen angled away and unreadable.',
    composition: 'Close and slightly from above at an angle, battery left of centre, probe leads curving across to the meter at the frame edge.',
    light: 'Cool shop light, shallow depth of field with the terminal sharp.',
    cam: '85 mm at f/2.8, 1/200 s, ISO 800, leaning over the fender',
  },
  diagnostics: {
    scene: 'A handheld automotive scan tool plugged by its cable into the diagnostic port under the dashboard of a 2010s car, driver door open, worn floor mat and a crumpled receipt on the floor. The scan tool screen is angled away and not readable.',
    composition: 'From outside the open driver door, low, looking up under the dash; the tool hangs right of centre, the steering column cuts the upper left corner.',
    light: 'Dim cabin with daylight spilling in from the door and the warm glow of dashboard warning lights.',
    cam: '24 mm at f/2.8, 1/60 s, ISO 2000, crouched at the door sill',
  },
  'tool-wall': {
    scene: 'A pegboard wall in a repair shop with well used hand tools: combination wrenches in a slightly uneven row, screwdrivers, pliers, a torque wrench, outline marks of tools that are missing because they are in use, a grease smear, an old wall calendar with no readable text half out of frame.',
    composition: 'At an angle along the wall rather than square on, so the rows recede to the right; a few tools hang crooked.',
    light: 'Raking light from a window on the left picking out the wear on the handles.',
    cam: '50 mm at f/4, 1/125 s, ISO 640, eye level',
  },
  tires: {
    scene: 'A car wheel with a winter tire mounted on a wheel balancing machine, just spinning down, a few stick-on wheel weights in the tray, a tire lever and chalk mark on the tread, a stack of four winter tires behind out of focus, black rubber dust on the machine.',
    composition: 'From the side and a little above, the wheel in the middle band and left of centre, the machine body running out of the right edge.',
    light: 'Cool overhead LED with daylight from the open door glinting on the rim.',
    cam: '35 mm at f/4, 1/60 s, ISO 1000, chest height',
  },
  suspension: {
    scene: 'A worn front suspension strut with its coil spring still on, lying on a steel workbench: oily dust caked on the strut body, a torn rubber boot, a rusty top mount, a new boxed strut with a plain box behind it, a spring compressor tool at the edge.',
    composition: 'From above at a low angle across the bench, the strut lying diagonally through the middle band, slightly right of centre; the bench edge cuts the lower left corner.',
    light: 'Cool shop light with a warm highlight from a window along the spring coils.',
    cam: '50 mm at f/4, 1/125 s, ISO 800, standing at the bench',
  },
  // ---------- Batch: more from the bays ----------
  cooling: {
    scene: 'An open radiator filler neck in a car engine bay with bright green coolant visible inside, the radiator cap set down on the plastic shroud, a cooling system pressure tester with a gauge (face angled away) beside it, a funnel and a drip of coolant on the black plastic.',
    composition: 'Close, from above at an angle, the filler neck and green coolant in the middle band just left of centre, the tester crossing toward the right edge.',
    light: 'Cool shop light and a bright work light making the green coolant glow.',
    cam: '50 mm at f/4, 1/160 s, ISO 800, over the front of the car',
  },
  'dash-lights': {
    scene: 'A dim car instrument cluster at ignition: amber check-engine and red battery warning lights glowing among the gauges, the needles at rest, a little dust on the clear cover, the top of the steering wheel rim crossing the frame. Only standard warning symbols, no readable text or numbers.',
    composition: 'From the driver seat, slightly off to the right, the glowing lights in the middle band left of centre, the wheel rim curving through the top and the right edge.',
    light: 'Dark cabin, the warning lights and soft daylight from the side window as the only light.',
    cam: '50 mm at f/2, 1/60 s, ISO 3200, driver eye level',
  },
  'headlight-aim': {
    scene: 'A headlight aiming machine on its wheeled stand lined up in front of a lit car headlight during a state inspection: the aimer lens and box close to the headlight, bright light spilling across the floor, a yellow floor line underfoot.',
    composition: 'From low beside the car at an angle, the aimer box and the lit headlight together in the middle band, slightly right of centre, the car body running off the left edge.',
    light: 'Dim bay, the headlight beam as the brightest light, cool fill from overhead.',
    cam: '35 mm at f/2.8, 1/100 s, ISO 1600, knee height',
  },
  'tread-gauge': {
    scene: 'A brass tread depth gauge pressed into the groove of a worn all-season tire still on a car, the tread shallow and uneven, small stones stuck in the grooves, the wheel rim at the edge with brake dust.',
    composition: 'Very close and low, from the side of the tire, the gauge standing in the middle band just left of centre, the tread curving away to the right.',
    light: 'Cool shop light with a warm glint on the brass.',
    cam: '90 mm macro at f/5.6, 1/125 s, ISO 1000, at tire height',
  },
  'step-diagnose': {
    scene: 'A mechanic in a navy work shirt, seen from behind over the shoulder with only the back of the head and shoulder in frame, holding up a phone to photograph a worn, cracked control arm bushing on a car raised on the lift; the phone screen shows the bushing, the work light clipped to the lift arm.',
    composition: 'Over-the-shoulder from behind and to the left, the shoulder and phone in the left third, the bushing right of centre; the lift arm runs diagonally.',
    light: 'Cool overhead light with a bright clip-on work light on the part.',
    cam: '35 mm at f/2.8, 1/125 s, ISO 1250, shoulder height',
  },
  'parts-shelves': {
    scene: 'The back parts room: grey steel shelving packed unevenly with boxed oil filters, belts hung on hooks, brake rotors in plain brown boxes, a few loose spark plug boxes, handwritten shelf labels too small to read, one box sticking out crooked.',
    composition: 'Along the aisle at an angle so the shelves recede to the left, one bright box near the middle band; uneven gaps.',
    light: 'A single fluorescent tube and daylight from a small window at the far end.',
    cam: '35 mm at f/4, 1/60 s, ISO 1600, eye level',
  },
  'old-and-new': {
    scene: 'Two neighbouring bays: a 1970s two-tone brown and cream pickup with patina on the left, and a new white compact electric hatchback with its charge port open on the right, a tool chest between them, both with hoods up.',
    composition: 'From a high corner of the shop, the pickup nearer and larger in the lower left, the hatchback further back and right; the cars are angled differently.',
    light: 'Cool overhead LED tubes mixed with daylight from the doors.',
    cam: '24 mm at f/5.6, 1/60 s, ISO 1000, from a step ladder',
  },
  'coffee-break': {
    scene: 'Two mechanics in navy work shirts, seen from behind, standing in the open bay door holding paper coffee cups and looking out at the gravel lot and maples; one leans on the door frame, the other stands with weight on one leg; a car with its hood up behind them in the bay. No faces visible.',
    composition: 'From inside the bay behind them, the two figures at different distances in the right half, the bright doorway off-centre and cut by the top edge.',
    light: 'Morning daylight flooding in, the men partly silhouetted, steam rising from one cup.',
    cam: '35 mm at f/4, 1/250 s, ISO 640, eye level',
  },
  // ---------- Batch: the front office ----------
  'office-counter': {
    scene: 'The small front office of a country garage: a worn oak counter, a key board on the cream beadboard wall behind with customer keys on blank paper tags and coloured rings, a coffee mug, a clipboard with blank work orders, a small potted plant, a window to the gravel lot.',
    composition: 'From the customer side at an angle, counter edge running diagonally from the lower left, key board right of centre and partly cut by the frame.',
    light: 'Soft morning light from the window, warm desk lamp.',
    cam: '35 mm at f/2.8, 1/100 s, ISO 1000, standing at the counter',
  },
  'step-call': {
    scene: 'A cream wall-mounted telephone with a long coiled cord hanging down beside an open paper appointment book on the oak counter, a pencil in the gutter, the handwriting a blur too small to read, a mug ring on the page, a stapler and a key on a tag nearby.',
    composition: 'From the side at a low angle along the counter, the book in the lower right, the phone and cord climbing the left third.',
    light: 'Soft window light from the right, warm lamp glow.',
    cam: '50 mm at f/2.8, 1/125 s, ISO 800, counter height',
  },
  'step-approve': {
    scene: 'A mechanic in a navy work shirt, seen from behind and slightly to the side so only the back of the head, ear and shoulder show, standing at the office window holding the cream wall phone to his ear and looking out at a customer car on the lot, a clipboard with a quote in the other hand.',
    composition: 'From behind and to the right, the figure in the left half, the window and the car outside right of centre and softly out of focus.',
    light: 'Backlit by the bright window, soft warm lamp fill on the shirt.',
    cam: '50 mm at f/2.8, 1/160 s, ISO 800, shoulder height',
  },
  'quote-clipboard': {
    scene: 'A handwritten itemised repair quote on a brown clipboard lying on the oak counter: rows of parts and labour written in blue ink, too small and soft to read, a ballpoint pen across it, a car key on a tag at the corner.',
    composition: 'From above at a slant, the clipboard tilted, its clip and top half sitting in the middle band slightly right of centre; the counter edge crosses the lower left.',
    light: 'Soft window light with a warm desk lamp highlight on the clip.',
    cam: '50 mm at f/4, 1/125 s, ISO 640, standing over the counter',
  },
  // ---------- Batch: the restoration corner ----------
  'resto-before': {
    scene: 'The rear quarter of a 1964 American four-door sedan in a barn-like restoration bay before work starts: heavy surface rust, bubbling faded paint, a rusted-through hole above the wheel arch, a dull chrome tail light bezel, flat tire, dust on the trunk lid.',
    composition: 'Rear three-quarter view from the left at hip height, the tail light right of centre, the wheel arch lower left, the car runs out of the frame. The after photo uses exactly this viewpoint.',
    light: 'Warm soft light from one tall window on the right, plywood walls behind.',
    cam: '35 mm at f/5.6, 1/60 s, ISO 800, tripod at hip height',
  },
  'resto-after': {
    scene: 'The same rear quarter of the same 1964 sedan after restoration, in the same bay: smooth fresh paint in a deep sea-green, re-chromed tail light bezel, new whitewall tire, the patch above the arch invisible.',
    composition: 'Exactly the same viewpoint, lens and framing as the before photo: rear three-quarter from the left at hip height, tail light right of centre.',
    light: 'The same warm window light from the right, a soft reflection of the window in the new paint.',
    cam: '35 mm at f/5.6, 1/60 s, ISO 800, tripod at hip height',
  },
  welding: {
    scene: 'A restoration welder in a leather jacket and dark welding helmet, seen from the side at a distance so no face is visible behind the helmet, MIG-welding a new patch panel into the rocker of the old sedan; bright sparks, clamps holding the panel.',
    composition: 'Side view from low and slightly behind the welder, who is in the left third; sparks spray toward the lower right; the car body runs out of frame.',
    light: 'The weld arc as the brightest point, cool fill from the shop, warm glow on the jacket.',
    cam: '50 mm at f/4, 1/500 s, ISO 800, knee height',
  },
  'bare-metal': {
    scene: 'A rear door from the 1964 sedan stripped to bare grey steel on a stand, with patches of grey and red-brown primer, sanding marks swirling across it, masking tape on the window frame, a sanding block on the stand.',
    composition: 'Angled view across the door from its hinge end, the door fills the right side diagonally, background soft.',
    light: 'Window light from the left raking across the surface to show the sanding swirls.',
    cam: '50 mm at f/4, 1/80 s, ISO 640, chest height',
  },
  'rust-cut': {
    scene: 'A rotten, rust-holed floor pan section cut out of the old sedan resting on a steel workbench, rough cut edges, flakes of rust around it, an angle grinder and a tape measure beside it.',
    composition: 'From above at an angle, the panel tilted and left of centre, grinder in the lower right corner partly out of frame.',
    light: 'Warm window light with soft shadows.',
    cam: '35 mm at f/5.6, 1/80 s, ISO 800, standing over the bench',
  },
  rotisserie: {
    scene: 'The stripped bare body shell of the 1964 sedan mounted on a red steel rotisserie and turned about 70 degrees onto its side, showing the underside in fresh red-brown epoxy primer, a few new welded patches, the plywood wall and a hanging extension cord behind.',
    composition: 'From a front corner at a low angle, the shell filling the frame diagonally from upper left to lower right, the rotisserie post near the left edge.',
    light: 'Warm light from the tall window plus one cool LED tube overhead.',
    cam: '24 mm at f/5.6, 1/60 s, ISO 1000, knee height',
  },
  'engine-stand': {
    scene: 'The rebuilt inline six-cylinder engine for the 1964 sedan on a red engine stand, freshly painted in factory turquoise with new gaskets, a restoration mechanic seen from the side at a distance, face turned away and cut by the frame, torquing a head bolt with a long torque wrench; a parts tray and a rag on the bench.',
    composition: 'From the opposite side of the engine at an angle, the engine in the left half, the arm and wrench of the mechanic reaching in from the right edge.',
    light: 'Warm window light from the side with a soft highlight on the new paint.',
    cam: '35 mm at f/4, 1/100 s, ISO 1000, chest height',
  },
  'wiring-harness': {
    scene: 'A new cloth-wrapped wiring harness laid out along a long plywood bench in its branches, each branch tagged with a blank paper tag, next to the old brittle harness with cracked insulation, a crimping tool and a roll of cloth tape.',
    composition: 'From above at a slant down the length of the bench, the harness branches spreading unevenly from the lower left to the upper right.',
    light: 'Warm window light raking across the bench.',
    cam: '28 mm at f/5.6, 1/60 s, ISO 800, standing at the end of the bench',
  },
  upholstery: {
    scene: 'The front bench seat of the 1964 sedan freshly covered in cream and sea-green vinyl with piped seams, standing on the floor on blankets, hog ring pliers and a few loose hog rings beside it, offcuts of vinyl and a roll of batting.',
    composition: 'From a front corner, low, the seat running diagonally out of the right side, the tools in the lower left.',
    light: 'Warm window light from the left, soft sheen on the vinyl.',
    cam: '35 mm at f/4, 1/80 s, ISO 800, seat height',
  },
  // ---------- Batch: the same car, from the barn to the road ----------
  'barn-find': {
    scene: 'The 1964 American four-door sedan as it was found, in a dim old Vermont hay barn: thick dust, loose hay on the roof and hood, faded paint with rust coming through, flat tires, cobwebs, an old wooden ladder against a post, light cutting through gaps in the barn boards.',
    composition: 'From a front three-quarter angle low by a barn post, the car in the middle band slightly right of centre; the post cuts the left edge.',
    light: 'Dark barn with blades of warm daylight through the board gaps, dust in the air.',
    cam: '35 mm at f/2.8, 1/60 s, ISO 3200, knee height',
  },
  'trailer-arrival': {
    scene: 'The dusty barn-find sedan being winched slowly down the tilted bed of a flatbed tow truck into the gravel lot outside the garage, a man in a work jacket and cap, seen from behind with his face away, guiding it with one hand on the fender; winch cable taut, wheel chocks on the gravel.',
    composition: 'From behind and to the side of the trailer, the man small in the left third, the car coming down diagonally toward the right; the white garage wall at the edge.',
    light: 'Bright overcast autumn light.',
    cam: '35 mm at f/5.6, 1/250 s, ISO 400, eye level',
  },
  'primer-booth': {
    scene: 'The body of the 1964 sedan in even grey primer inside a bright white paint booth, windows and wheel arches masked with paper and tape, a few dry overspray marks on the paper, a spray gun hanging on a hook, filters in the walls.',
    composition: 'Front three-quarter view from the right at a slight height, the car body left of centre angled away; the booth door frame cuts the right edge.',
    light: 'Even bright booth light from the ceiling panels, soft shadows, slight haze.',
    cam: '28 mm at f/5.6, 1/125 s, ISO 400, eye level',
  },
  'chrome-bumper': {
    scene: 'The rear bumper of the 1964 sedan, just back from the chrome platers, leaning on grey moving blankets against the plywood wall, a mirror-bright surface reflecting the shop and the window, a little packing tape and a bubble-wrap scrap on the floor.',
    composition: 'From a low angle along the bumper, which runs diagonally across the frame from the lower left; the brightest reflection sits right of centre.',
    light: 'Warm window light with a long sharp reflection in the chrome.',
    cam: '50 mm at f/4, 1/80 s, ISO 640, floor height',
  },
  'first-drive': {
    scene: 'The finished 1964 sedan in deep sea-green with whitewall tires driving away down a narrow two-lane country road lined with orange and yellow maples, the driver a faint silhouette through the rear window, a few leaves blown up behind the car.',
    composition: 'From the roadside behind the car, the car in the lower middle and left of centre, the road curving away to the right; tree trunks frame one side only.',
    light: 'Late afternoon autumn sun from the side, long shadows across the road.',
    cam: '85 mm at f/4, 1/500 s, ISO 400, standing at the roadside',
  },
  // ---------- Batch: background texture ----------
  'floor-texture': {
    scene: 'Close top-down view of a worn concrete workshop floor: grey epoxy paint worn through to bare concrete in patches, old oil stains of different sizes, a faint tire mark, a hairline crack, a few flecks of dried yellow line paint and grit. Nothing else in frame: no tools, no feet, no drain.',
    composition: 'Straight down but very slightly skewed, with the stains and the crack spread unevenly so no part repeats or mirrors another; the darkest stain sits low and to the left.',
    light: 'Flat, even overhead LED light with no hot spot, so it works as a seamless background texture.',
    cam: '35 mm at f/8, 1/30 s, ISO 400, camera on a stand pointing straight down',
  },
};

export const STYLE = 'Photorealistic documentary photograph for the website of Hillside Garage, a small family-run car repair and classic restoration shop on a gravel hill road in rural Vermont, USA. It must look like a real unedited photo taken by a professional photographer on a full-frame mirrorless camera, not a render or an illustration.';
export const LOOK = 'Colour and mood: cool concrete greys, worn steel and oil blacks, with one warm amber accent somewhere in the frame (a work light, a tag, a strap or a glowing lamp); natural white balance, gentle filmic contrast, no colour grading trend, no teal-and-orange.';
export const REALISM = 'Realism: true-to-life materials with real wear, dust, grease, fingerprints, scuffs and chipped paint; physically correct light, shadows and reflections; real-world scale; mechanical parts with correct, believable detail (bolts, hoses and wires connect where they should); natural sensor grain matching the ISO, slight lens vignetting and a soft focus fall-off; fine detail that stays crisp at 100% zoom. No over-smoothed or waxy surfaces, no plastic sheen, no HDR halos, no artificial bloom, no over-sharpening, no AI artefacts.';
export const AVOID = 'faces, eyes, people facing the camera, blurred or hidden faces, portraits, readable text, letters or numbers, logos, brand badges, license plates with characters, watermarks, signatures, generator logos or sparkles in a corner, borders, frames, white edges, rounded corners, drop shadows, letterbox bars, vignette boxes, a photo of a printed or framed picture, mirrored halves, centred subjects, matching pairs, tidy rows, one-point straight-on views, a catalogue-perfect, stock-photo or CGI look, plastic or waxy surfaces, over-smoothed skin or metal, over-sharpened HDR, extra fingers, warped tools, melted or impossible metal shapes, duplicated objects, floating parts';
