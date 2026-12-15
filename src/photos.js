// Every photo slot on the site (exactly 50), grouped into generation batches.
// The prompt numbers and file names come from the order of BATCHES, so renumbering is one change here.
// A photo file is named "<number>-<slug of its caption>.jpg"; the photo script ignores the leading number.

export const BATCHES = [
  {
    name: 'Outside the shop in autumn',
    note: 'The same white clapboard garage with three roll-up doors and a grey-green trim, the same puddled gravel lot and the same late-September maples, all on one bright overcast-to-sunny autumn day.',
    slots: ['shop-exterior', 'gravel-lot', 'quarry-turnoff', 'key-drop', 'old-parts-trunk', 'step-home'],
  },
  {
    name: 'A snowy morning',
    note: 'The same garage and lot after a fresh overnight snowfall: blue morning light, grey sky, ploughed gravel showing through, breath-cold air.',
    slots: ['snow-morning', 'jump-leads'],
  },
  {
    name: "Customers' cars in the lot",
    note: 'Six customer cars, each parked alone in the same gravel lot beside the same white clapboard wall, under the same soft overcast autumn sky, shot with the same lens from about the same height.',
    slots: ['review-outback', 'review-ranger', 'review-valiant', 'review-fit', 'review-rav4', 'review-wrangler'],
  },
  {
    name: 'Inside the bays',
    note: 'One workshop under the same cool overhead LED tubes mixed with daylight from the open doors: grey epoxy floor worn to concrete, red tool chests, the same blue two-post lifts.',
    slots: ['bay-lift', 'engine-bay', 'brakes', 'oil-change', 'electrics', 'diagnostics', 'tool-wall', 'tires', 'suspension'],
  },
  {
    name: 'More from the bays',
    note: 'The same bays, light and materials as the batch before, plus the parts room at the back: close details, the morning break, two cars side by side.',
    slots: ['cooling', 'dash-lights', 'headlight-aim', 'tread-gauge', 'step-diagnose', 'parts-shelves', 'old-and-new', 'coffee-break'],
  },
  {
    name: 'The front office',
    note: 'The small front office: the same worn oak counter, cream-painted beadboard walls, a window onto the lot, soft morning light and one warm desk lamp.',
    slots: ['office-counter', 'step-call', 'step-approve', 'quote-clipboard'],
  },
  {
    name: 'The restoration corner',
    note: 'The back bay with plywood walls and warm light from one tall window. Every photo shows the same car, a 1964 four-door American sedan that ends up deep sea-green; the before and after share one viewpoint.',
    slots: ['resto-before', 'resto-after', 'welding', 'bare-metal', 'rust-cut', 'rotisserie', 'engine-stand', 'wiring-harness', 'upholstery'],
  },
  {
    name: 'The same car, from the barn to the road',
    note: 'The rest of the journey of that same 1964 sedan: found in a barn, brought in on a trailer, primed, chromed and driven away. Same car, same autumn, matching colour from rust to sea-green.',
    slots: ['barn-find', 'trailer-arrival', 'primer-booth', 'chrome-bumper', 'first-drive'],
  },
  {
    name: 'Background texture',
    note: 'A plain surface the site lays faintly behind the dark restoration band; it must read as an even texture with no single subject.',
    slots: ['floor-texture'],
  },
];

// ratio is the frame's shape on desktop; crops lists every other shape the frame takes.
// pill: also shown as a small rounded 3:2 pill in a moving strip next to the word given.
const SVC = ['16:9 on tablets', '1:1 thumbnail on phones'];
export const PHOTOS = {
  // 1 outside
  'shop-exterior': { caption: 'The garage at the top of Quarry Road at first light', where: 'Shop section, the big photo of the collage; strip 2 pill', pill: 'Since 1987', ratio: '16:9', crops: ['4:5 on phones'], width: 2400, alt: 'Hillside Garage, a white clapboard workshop with three roll-up doors at the top of a gravel road, at first light' },
  'gravel-lot': { caption: 'Customer cars waiting in the gravel lot', where: 'Strip 2 pill', pill: 'Quarry Road', ratio: '3:2', crops: [], width: 1080, alt: 'Three customer cars parked at odd angles in a puddled gravel lot beside the garage' },
  'quarry-turnoff': { caption: 'The gravel turnoff from Quarry Road', where: 'Booking section, photo row under the contact details (middle)', ratio: '4:5', crops: ['1:1 on phones'], width: 1080, alt: 'A gravel driveway turning off a country road toward the garage, with a dented mailbox on a post' },
  'key-drop': { caption: 'After hours key drop in the office door', where: 'Booking section, photo row under the contact details (right)', ratio: '4:5', crops: ['1:1 on phones'], width: 1080, alt: 'A brass key drop slot in a painted wooden door, with a key envelope half pushed in' },
  'old-parts-trunk': { caption: 'Old brake pads in a bag in the customer trunk', where: 'Shop section, the "Your parts back" promise', ratio: '4:3', crops: [], width: 1080, alt: 'A clear bag of worn brake pads and an old filter in the open trunk of a customer car' },
  'step-home': { caption: 'A finished car rolling out of the bay into daylight', where: 'How it works, step 4 "Drive home"', ratio: '3:2', crops: ['16:9 on tablets and phones'], width: 1600, alt: 'A repaired hatchback rolling out of an open bay door into autumn daylight' },
  // 2 snow
  'snow-morning': { caption: 'Bay doors open on a snowy morning', where: 'Shop section collage; strip 2 pill', pill: 'Wexley, Vermont', ratio: '4:5', crops: ['1:1 on phones'], width: 1080, alt: 'The garage bay doors open onto a freshly snowed gravel lot, a car with snow on its roof waiting outside' },
  'jump-leads': { caption: 'Jumper cables on a battery on a cold morning', where: 'Strip 1 pill', pill: "Won't start", ratio: '3:2', crops: [], width: 1080, alt: 'Red and black jumper cable clamps on a car battery in a cold engine bay' },
  // 3 reviews
  'review-outback': { caption: 'A muddy Subaru Outback wagon in the lot', where: 'Reviews, Marisol Peña', ratio: '3:2', crops: [], width: 1080, alt: 'A muddy dark green 2015 station wagon parked in the gravel lot' },
  'review-ranger': { caption: 'An old Ford Ranger pickup in the lot', where: 'Reviews, Dale Whitcomb', ratio: '3:2', crops: [], width: 1080, alt: 'A faded red 1998 compact pickup with a dented tailgate in the gravel lot' },
  'review-valiant': { caption: 'A Plymouth Valiant back on its wheels', where: 'Reviews, Ruth Albrecht', ratio: '3:2', crops: [], width: 1080, alt: 'A pale blue 1964 compact sedan, freshly running again, in the gravel lot' },
  'review-fit': { caption: 'A small Honda Fit hatchback in the lot', where: 'Reviews, Theo Lindqvist', ratio: '3:2', crops: [], width: 1080, alt: 'A small silver 2011 hatchback with a roof box in the gravel lot' },
  'review-rav4': { caption: 'A Toyota RAV4 after its brake job', where: 'Reviews, Priya Raman', ratio: '3:2', crops: [], width: 1080, alt: 'A grey 2019 compact SUV parked in the gravel lot after a brake job' },
  'review-wrangler': { caption: 'An old Jeep Wrangler with a soft top', where: 'Reviews, Gus Ferreira', ratio: '3:2', crops: [], width: 1080, alt: 'A dark green 2006 off-roader with a canvas soft top in the gravel lot' },
  // 4 bays
  'bay-lift': { caption: 'A mechanic under a sedan raised on the lift', where: 'Shop section collage', ratio: '3:2', crops: ['1:1 on phones'], width: 1600, people: true, alt: 'A mechanic seen from behind, working under a sedan raised on a two-post lift' },
  'engine-bay': { caption: 'Open engine bay during a timing belt job', where: 'Services, "Engine and transmission"', ratio: '4:5', crops: SVC, width: 1080, alt: 'An open engine bay with the timing cover off and a new belt ready' },
  brakes: { caption: 'Worn brake rotor and caliper with the wheel off', where: 'Services, "Brakes and suspension"; strip 1 pill', pill: 'Squeaky brakes', ratio: '4:5', crops: SVC, width: 1080, alt: 'A scored brake rotor and caliper on a hub with the wheel removed' },
  'oil-change': { caption: 'Hands draining old oil into a pan under the car', where: 'Services, "Service and inspection"', ratio: '4:5', crops: SVC, width: 1080, people: true, alt: 'Gloved hands loosening a drain plug as dark oil runs into a pan' },
  electrics: { caption: 'Multimeter probes on a corroded battery terminal', where: 'Services, "Electrical"', ratio: '4:5', crops: SVC, width: 1080, alt: 'Multimeter probes testing a corroded car battery terminal' },
  diagnostics: { caption: 'Scan tool plugged in under the dashboard', where: 'Services, "Diagnostics"', ratio: '4:5', crops: SVC, width: 1080, alt: 'A handheld scan tool plugged into the diagnostic port under a dashboard' },
  'tool-wall': { caption: 'Pegboard wall of well used hand tools', where: 'Shop section collage', ratio: '4:5', crops: [], width: 1080, alt: 'A pegboard wall of hand tools with a few gaps where tools are in use' },
  tires: { caption: 'A tire on the balancing machine', where: 'Services, "Tires and alignment"', ratio: '4:5', crops: SVC, width: 1080, alt: 'A car wheel spinning down on a tire balancing machine, wheel weights on the tray' },
  suspension: { caption: 'A worn strut and spring on the bench', where: 'Strip 1 pill', pill: 'Clunk over bumps', ratio: '3:2', crops: [], width: 1080, alt: 'A worn, oily suspension strut with its coil spring lying on a steel workbench' },
  // 5 more bays
  cooling: { caption: 'A radiator cap off and green coolant', where: 'Services, "Heating and cooling"; strip 1 pill', pill: 'Overheating', ratio: '4:5', crops: SVC, width: 1080, alt: 'An open radiator filler neck with bright green coolant and a pressure tester beside it' },
  'dash-lights': { caption: 'Warning lights glowing on an instrument cluster', where: 'Strip 1 pill', pill: 'Warning lights', ratio: '3:2', crops: [], width: 1080, alt: 'Amber and red warning lights glowing on a dim car instrument cluster' },
  'headlight-aim': { caption: 'A headlight aimer lined up on a headlight', where: 'Strip 1 pill', pill: 'Inspection due', ratio: '3:2', crops: [], width: 1080, alt: 'A headlight aiming machine lined up in front of a lit car headlight' },
  'tread-gauge': { caption: 'A tread depth gauge in a worn tire groove', where: 'Shop section, the "State inspections" promise; strip 2 pill', pill: 'State inspections', ratio: '4:3', crops: [], width: 1080, alt: 'A brass tread depth gauge pressed into the groove of a worn tire' },
  'step-diagnose': { caption: 'A mechanic photographing the worn part', where: 'How it works, step 2 "We diagnose"', ratio: '3:2', crops: ['16:9 on tablets and phones'], width: 1600, people: true, alt: 'A mechanic, seen from behind, photographing a worn control arm bushing with a phone' },
  'parts-shelves': { caption: 'Steel shelves of boxed parts in the back room', where: 'Shop section collage', ratio: '4:5', crops: ['1:1 on phones'], width: 1080, alt: 'Grey steel shelving packed with boxed filters, belts and brake parts' },
  'old-and-new': { caption: 'An old pickup and a new hatchback in neighbouring bays', where: 'Shop section, the "Any age of car" promise', ratio: '4:3', crops: [], width: 1080, alt: 'A 1970s pickup and a new electric hatchback side by side in two bays' },
  'coffee-break': { caption: 'Morning coffee by the open bay door', where: 'Shop section collage', ratio: '3:2', crops: ['1:1 on phones'], width: 1600, people: true, alt: 'Two mechanics seen from behind drinking coffee in the open bay door, looking out at the lot' },
  // 6 office
  'office-counter': { caption: 'Front office counter with tagged customer keys', where: 'Booking section, photo row under the contact details (left)', ratio: '4:5', crops: ['1:1 on phones'], width: 1080, alt: 'A worn wooden counter with a board of tagged customer keys behind it' },
  'step-call': { caption: 'The shop phone beside the appointment book', where: 'How it works, step 1 "Book a slot"', ratio: '3:2', crops: ['16:9 on tablets and phones'], width: 1600, alt: 'A cream wall phone with a coiled cord above an open paper appointment book on the counter' },
  'step-approve': { caption: 'Calling the owner before any work starts', where: 'How it works, step 3 "You approve"', ratio: '3:2', crops: ['16:9 on tablets and phones'], width: 1600, people: true, alt: 'A mechanic seen from behind on the office phone, looking out of the window at a car in the lot' },
  'quote-clipboard': { caption: 'An itemized quote on a clipboard', where: 'Shop section, the "Written quotes" promise; strip 2 pill', pill: 'Written quotes', ratio: '4:3', crops: [], width: 1080, alt: 'A handwritten itemized quote on a clipboard with a pen, on the office counter' },
  // 7 resto corner
  'resto-before': { caption: 'Rusted rear quarter of a 1960s sedan before restoration', where: 'Restoration, before and after slider (before)', ratio: '4:3', crops: ['4:5 on phones'], width: 1600, alt: 'The rusted rear quarter and tail light of a 1960s sedan before restoration' },
  'resto-after': { caption: 'The same rear quarter after restoration', where: 'Restoration, before and after slider (after)', ratio: '4:3', crops: ['4:5 on phones'], width: 1600, alt: 'The same rear quarter after restoration, in fresh paint with new chrome' },
  welding: { caption: 'Welding a new patch panel into a rocker', where: 'Restoration band, beside the list', ratio: '4:5', crops: ['1:1 on phones'], width: 1080, people: true, alt: 'A welder seen from the side fitting a new patch panel into a car rocker, sparks flying' },
  'bare-metal': { caption: 'Door skin stripped to bare metal and spot primer', where: 'Restoration band, beside the list', ratio: '3:2', crops: [], width: 1600, alt: 'A car door stripped to bare steel with patches of grey primer' },
  'rust-cut': { caption: 'Rotten floor pan cut out of an old car', where: 'Services, "Classic restoration"', ratio: '4:5', crops: SVC, width: 1080, alt: 'A rusted floor pan section cut out and resting on a workbench' },
  rotisserie: { caption: 'The bare shell turned on its side on a rotisserie', where: 'Restoration, "From the barn to the road" stage 3', ratio: '4:5', crops: [], width: 1080, alt: 'A stripped 1960s sedan body shell mounted on a steel rotisserie, tilted on its side' },
  'engine-stand': { caption: 'The straight six rebuilt on an engine stand', where: 'Restoration, "From the barn to the road" stage 4', ratio: '4:5', crops: [], width: 1080, people: true, alt: 'A rebuilt inline six engine on a red engine stand, a mechanic seen from the side torquing a bolt' },
  'wiring-harness': { caption: 'A new wiring harness laid out on the bench', where: 'Restoration, "From the barn to the road" stage 5', ratio: '4:5', crops: [], width: 1080, alt: 'A new cloth-wrapped wiring harness laid out on a plywood bench beside the old brittle one' },
  upholstery: { caption: 'The front bench seat in new vinyl', where: 'Restoration, "From the barn to the road" stage 6', ratio: '4:5', crops: [], width: 1080, alt: 'A front bench seat freshly covered in cream and green vinyl, hog rings and pliers beside it' },
  // 8 journey
  'barn-find': { caption: 'The sedan as we found it in a barn', where: 'Restoration, "From the barn to the road" stage 1; strip 2 pill', pill: 'Barn finds welcome', ratio: '4:5', crops: [], width: 1080, alt: 'A dusty 1964 sedan under hay and pigeon droppings in a dim old barn' },
  'trailer-arrival': { caption: 'Winching the sedan off the trailer', where: 'Restoration, "From the barn to the road" stage 2', ratio: '4:5', crops: [], width: 1080, people: true, alt: 'The dusty sedan being winched down a flatbed trailer in the gravel lot, a man seen from behind guiding it' },
  'primer-booth': { caption: 'The body in grey primer in the paint booth', where: 'Restoration, "From the barn to the road" stage 7', ratio: '4:5', crops: [], width: 1080, alt: 'The sedan body in even grey primer, masked off, in a bright white paint booth' },
  'chrome-bumper': { caption: 'The rear bumper back from the chrome platers', where: 'Restoration, "From the barn to the road" stage 8', ratio: '4:5', crops: [], width: 1080, alt: 'A freshly re-chromed 1960s rear bumper leaning on moving blankets, reflecting the shop' },
  'first-drive': { caption: 'The finished sedan heading down Quarry Road', where: 'Restoration, "From the barn to the road" stage 9', ratio: '4:5', crops: [], width: 1080, alt: 'The restored sea-green sedan driving away down a tree-lined country road in autumn' },
  // 9 texture
  'floor-texture': { caption: 'Worn concrete shop floor with old oil stains', where: 'Behind the dark restoration band, faint', ratio: '16:9', crops: ['9:16 on phones'], width: 2400, alt: '' },
};

export const slugify = (s) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// slot -> { n, file, batch }
export const NUMBERS = (() => {
  const out = {}; let n = 0;
  BATCHES.forEach((b, bi) => b.slots.forEach((slot) => { n++; out[slot] = { n, batch: bi + 1, file: `${n}-${slugify(PHOTOS[slot].caption)}.jpg` }; }));
  return out;
})();
