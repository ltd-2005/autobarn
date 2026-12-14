// Every photo slot on the site, grouped into generation batches.
// The prompt numbers and file names come from the order of BATCHES, so renumbering is one change here.
// A photo file is named "<number>-<slug of its caption>.jpg"; the photo script ignores the leading number.

export const BATCHES = [
  {
    name: 'Outside the shop on the hill',
    note: 'The same white clapboard garage with three roll-up doors, the same gravel lot and the same two-lane road down the hill.',
    slots: ['shop-exterior', 'road-dusk'],
  },
  {
    name: 'Inside the bays',
    note: 'One workshop under the same cool overhead LED light mixed with daylight from the open doors: grey epoxy floor, red tool chests, the same blue two-post lift.',
    slots: ['bay-lift', 'engine-bay', 'brakes', 'oil-change', 'electrics', 'diagnostics', 'tool-wall'],
  },
  {
    name: 'The restoration corner',
    note: 'The back bay, warmer light from one tall window, plywood walls; the before and after shots share one viewpoint and the same car.',
    slots: ['resto-before', 'resto-after', 'welding', 'bare-metal', 'rust-cut'],
  },
  {
    name: 'Front office and handover',
    note: 'The small front office and a customer car parked in the lot outside it, soft morning light.',
    slots: ['office-counter', 'old-parts-trunk'],
  },
  {
    name: 'Background texture',
    note: 'A plain surface the site lays faintly behind the dark restoration band; it must read as an even texture with no single subject.',
    slots: ['floor-texture'],
  },
];

// ratio is the frame's shape on desktop; crops lists every other shape the frame takes.
export const PHOTOS = {
  'shop-exterior': { caption: 'The garage at the top of Quarry Road at first light', ratio: '16:9', crops: ['4:5 on phones', '3:2 rounded pill in a moving strip'], width: 2400, alt: 'Hillside Garage, a white clapboard workshop with three roll-up doors at the top of a gravel road, at first light' },
  'road-dusk': { caption: 'Quarry Road winding down the hill at dusk', ratio: '16:9', crops: ['9:16 full-screen footer on phones'], width: 2400, alt: 'A two-lane country road winding down a wooded hill at dusk' },
  'bay-lift': { caption: 'A mechanic under a sedan raised on the lift', ratio: '3:2', crops: ['1:1 on phones'], width: 1600, people: true, alt: 'A mechanic seen from behind, working under a sedan raised on a two-post lift' },
  'engine-bay': { caption: 'Open engine bay during a timing belt job', ratio: '4:5', crops: ['16:9 on tablets', '1:1 thumbnail on phones', '3:2 rounded pill in a moving strip'], width: 1080, alt: 'An open engine bay with the timing cover off and a new belt ready' },
  brakes: { caption: 'Worn brake rotor and caliper with the wheel off', ratio: '4:5', crops: ['16:9 on tablets', '1:1 thumbnail on phones', '3:2 rounded pill in a moving strip'], width: 1080, alt: 'A scored brake rotor and caliper on a hub with the wheel removed' },
  'oil-change': { caption: 'Hands draining old oil into a pan under the car', ratio: '4:5', crops: ['16:9 on tablets', '1:1 thumbnail on phones'], width: 1080, people: true, alt: 'Gloved hands loosening a drain plug as dark oil runs into a pan' },
  electrics: { caption: 'Multimeter probes on a corroded battery terminal', ratio: '4:5', crops: ['16:9 on tablets', '1:1 thumbnail on phones', '3:2 rounded pill in a moving strip'], width: 1080, alt: 'Multimeter probes testing a corroded car battery terminal' },
  diagnostics: { caption: 'Scan tool plugged in under the dashboard', ratio: '4:5', crops: ['16:9 on tablets', '1:1 thumbnail on phones', '3:2 rounded pill in a moving strip'], width: 1080, alt: 'A handheld scan tool plugged into the diagnostic port under a dashboard' },
  'tool-wall': { caption: 'Pegboard wall of well used hand tools', ratio: '4:5', crops: ['3:2 rounded pill in a moving strip'], width: 1080, alt: 'A pegboard wall of hand tools with a few gaps where tools are in use' },
  'resto-before': { caption: 'Rusted rear quarter of a 1960s sedan before restoration', ratio: '4:3', crops: ['4:5 on phones', '3:2 rounded pill in a moving strip'], width: 1600, alt: 'The rusted rear quarter and tail light of a 1960s sedan before restoration' },
  'resto-after': { caption: 'The same rear quarter after restoration', ratio: '4:3', crops: ['4:5 on phones', '3:2 rounded pill in a moving strip'], width: 1600, alt: 'The same rear quarter after restoration, in fresh paint with new chrome' },
  welding: { caption: 'Welding a new patch panel into a rocker', ratio: '4:5', crops: ['1:1 on phones'], width: 1080, people: true, alt: 'A welder seen from the side fitting a new patch panel into a car rocker, sparks flying' },
  'bare-metal': { caption: 'Door skin stripped to bare metal and spot primer', ratio: '3:2', crops: ['3:2 rounded pill in a moving strip'], width: 1600, alt: 'A car door stripped to bare steel with patches of grey primer' },
  'rust-cut': { caption: 'Rotten floor pan cut out of an old car', ratio: '4:5', crops: ['16:9 on tablets', '1:1 thumbnail on phones', '3:2 rounded pill in a moving strip'], width: 1080, alt: 'A rusted floor pan section cut out and resting on a workbench' },
  'floor-texture': { caption: 'Worn concrete shop floor with old oil stains', ratio: '16:9', crops: ['9:16 on phones'], width: 2400, alt: '' },
  'office-counter': { caption: 'Front office counter with tagged customer keys', ratio: '4:5', crops: ['3:2 rounded pill in a moving strip'], width: 1080, alt: 'A worn wooden counter with a board of tagged customer keys behind it' },
  'old-parts-trunk': { caption: 'Old brake pads in a bag in the customer trunk', ratio: '1:1', crops: ['3:2 rounded pill in a moving strip'], width: 1080, alt: 'A clear bag of worn brake pads and an old filter in the open trunk of a customer car' },
};

export const slugify = (s) => s.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// slot -> { n, file, batch }
export const NUMBERS = (() => {
  const out = {}; let n = 0;
  BATCHES.forEach((b, bi) => b.slots.forEach((slot) => { n++; out[slot] = { n, batch: bi + 1, file: `${n}-${slugify(PHOTOS[slot].caption)}.jpg` }; }));
  return out;
})();
