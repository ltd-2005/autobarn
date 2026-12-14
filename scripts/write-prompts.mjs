// Writes docs/image-prompts.md from the photo list in src/photos.js and the scenes in scripts/prompt-data.mjs.
// usage: node scripts/write-prompts.mjs
import fs from 'node:fs';
import path from 'node:path';
import { BATCHES, PHOTOS, NUMBERS } from '../src/photos.js';
import { SCENES, STYLE, AVOID } from './prompt-data.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const r = (s) => s.split(':').map(Number);
const keep = (from, to) => { // share of the frame the tighter crop keeps
  const [a, b] = r(from), [c, d] = r(to.split(' ')[0]), A = a / b, C = c / d;
  return C < A ? `the middle ${Math.round((C / A) * 100)}% of the width` : `the middle ${Math.round((A / C) * 100)}% of the height`;
};
const px = (slot) => { const [a, b] = r(PHOTOS[slot].ratio), w = Math.max(PHOTOS[slot].width, 1600); return `${w} x ${Math.round((w * b) / a)} px`; };

const range = (ns) => (ns.length > 1 ? `photos ${ns[0]} to ${ns.at(-1)}` : `photo ${ns[0]}`);
const all = Object.keys(NUMBERS).sort((a, b) => NUMBERS[a].n - NUMBERS[b].n);
const people = all.filter((s) => PHOTOS[s].people);
let md = `# Hillside Garage: image prompts

${all.length} photos for the site, numbered in generation order. Generate each batch in one sitting with the same tool and the same settings, so the light, colors and places match across it.

Save every photo into the \`photos/\` folder with the file name given under its prompt, for example \`${NUMBERS[all[0]].file}\`. The number at the front only keeps the files in order: the photo script ignores it, so the plain caption name or the slot name (\`${all[0]}.jpg\`) also works. Then run \`npm run photos\`, or just commit the files: every build runs the script, crops each photo to its frame, and makes AVIF and WebP copies in several sizes. Until a slot has a photo, the site shows a halftone placeholder with the slot's number in the corner.

${people.length} of the ${all.length} photos have people in them (${people.map((s) => NUMBERS[s].n).join(', ')}). Nobody faces the camera and no face is visible anywhere.

## Batches

${BATCHES.map((b, i) => { const ns = b.slots.map((s) => NUMBERS[s].n); return `- Batch ${i + 1}: ${b.name} (${range(ns)}). ${b.note}`; }).join('\n')}

## How the pictures are cropped

Each frame on the site has a fixed shape, and some frames change shape on phones. Every prompt gives the shape to generate and every tighter crop it gets. Keep the main subject inside the middle half of the picture, a little off centre, so it survives every crop. Generate at the size given or larger; the script scales down and never up.

Twelve photos also appear as small rounded pills (a 3:2 centre crop) inside the two moving strips of words. At that size only one bold, simple subject in the middle band of the picture reads, so keep it there; none of the pill photos has a person in it. Photo 2 is now the full-screen backdrop of the footer, darkened under large lettering, and photo 17 is a plain texture laid faintly behind the dark restoration band.

## Rules for the edges

Every picture must run to all four edges: no white or colored border, frame, mat, rounded corners, drop shadow, letterbox bars, vignette box, and nothing in the corners (no watermark, logo, sparkle or text). Never a photo of a printed or framed picture. Some generators stamp their own logo in a corner, and a prompt cannot remove it: regenerate with another tool, or ask me to have the photo script trim a plain border or corner as a safety net. Don't save a file with a stamp on it.

## Avoid in every prompt

${AVOID}.
`;

BATCHES.forEach((b, bi) => {
  const ns = b.slots.map((s) => NUMBERS[s].n);
  md += `\n# Batch ${bi + 1}: ${b.name} (${range(ns)})\n\n${b.note}\n`;
  for (const slot of b.slots) {
    const p = PHOTOS[slot], s = SCENES[slot], n = NUMBERS[slot];
    const crops = p.crops.length ? ` On the site it is also cropped to ${p.crops.map((c) => `${c} (keeps ${keep(p.ratio, c)})`).join(' and ')}.` : '';
    const peopleLine = p.people ? ' PEOPLE: the person is seen from behind or from the side at a distance, the face is never visible and never blurred; no one looks toward the camera.' : ' No people in this photo.';
    md += `
## ${n.n}. ${p.caption}

File name: \`${n.file}\`

Prompt: ${STYLE} ${s.scene} LIGHT: ${s.light} COMPOSITION: ${s.composition} Asymmetric, uneven and lived-in, with small real imperfections; nothing mirrored or perfectly centred.${peopleLine} EDGE TO EDGE: the photograph fills the whole canvas to all four edges, with no border, frame, rounded corners, watermark, logo or text anywhere. Aspect ratio ${p.ratio}, at least ${px(slot)}.${crops} Avoid: ${AVOID}.
`;
  }
});

fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs', 'image-prompts.md'), md.replace(/[—–]/g, '-'));
console.log('wrote docs/image-prompts.md');
