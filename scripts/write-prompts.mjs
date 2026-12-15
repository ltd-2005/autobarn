// Writes docs/image-prompts.md from the photo list in src/photos.js and the scenes in scripts/prompt-data.mjs.
// Every prompt is written out in full (style, batch look, light, camera, format, crops, realism, avoid list),
// so each one can be pasted into an image generator on its own.
// usage: node scripts/write-prompts.mjs
import fs from 'node:fs';
import path from 'node:path';
import { BATCHES, PHOTOS, NUMBERS } from '../src/photos.js';
import { SCENES, STYLE, LOOK, REALISM, AVOID } from './prompt-data.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const r = (s) => s.split(':').map(Number);
const keep = (from, to) => { // share of the frame the tighter crop keeps
  const [a, b] = r(from), [c, d] = r(to.split(' ')[0]), A = a / b, C = c / d;
  if (Math.abs(A - C) < 0.01) return 'the whole frame';
  return C < A ? `the middle ${Math.round((C / A) * 100)}% of the width` : `the middle ${Math.round((A / C) * 100)}% of the height`;
};
const px = (slot) => { // generation size: at least 2048 px on the long side, and never below the site's largest width
  const [a, b] = r(PHOTOS[slot].ratio), long = Math.max(PHOTOS[slot].width, 2048);
  return a >= b ? `${long} x ${Math.round((long * b) / a)} px` : `${Math.round((long * a) / b)} x ${long} px`;
};
const orient = (ratio) => { const [a, b] = r(ratio); return a > b ? 'landscape' : a < b ? 'portrait' : 'square'; };
const range = (ns) => (ns.length > 1 ? `photos ${ns[0]} to ${ns.at(-1)}` : `photo ${ns[0]}`);
const all = Object.keys(NUMBERS).sort((a, b) => NUMBERS[a].n - NUMBERS[b].n);
const people = all.filter((s) => PHOTOS[s].people);
const pills = all.filter((s) => PHOTOS[s].pill);
const texture = all.filter((s) => PHOTOS[s].alt === '');
const ns = (list) => list.map((s) => NUMBERS[s].n).join(', ');
const missing = all.filter((s) => !SCENES[s]);
if (missing.length) throw new Error(`no scene for ${missing.join(', ')}`);

let md = `# Hillside Garage: image prompts

${all.length} photos, one for every photo frame on the site, numbered in generation order. The site uses exactly these ${all.length} images and no others. Every prompt below is complete on its own: it carries the shared style, the batch look, the light, the camera settings, the shape and size, the crops, the realism notes and the avoid list, so you can paste any single prompt into your image generator as it is.

Generate each batch in one sitting with the same tool, model and settings, so the light, colours and places match across it. If your tool has a separate negative prompt box, paste the "Avoid" part there as well. Each prompt is about 3,200 to 4,200 characters; if your tool cuts prompts shorter than that, move the "Avoid" part into the negative prompt box and keep the rest.

Save every photo into the \`photos/\` folder with the file name given under its prompt, for example \`${NUMBERS[all[0]].file}\`. The number at the front only keeps the files in order: the photo script ignores it, so the plain caption name or the slot name (\`${all[0]}.jpg\`) also works. Then run \`npm run photos\`, or just commit the files: every build runs the script, crops each photo to its frame, and makes AVIF and WebP copies in several sizes. Until a slot has a photo, the site shows a halftone placeholder with the slot's number in the corner.

${people.length} of the ${all.length} photos have people in them (${ns(people)}). Nobody faces the camera and no face is visible anywhere on the site.

## Batches

${BATCHES.map((b, i) => `- Batch ${i + 1}: ${b.name} (${range(b.slots.map((s) => NUMBERS[s].n))}). ${b.note}`).join('\n')}

## Where each photo goes

| No. | Photo | Where on the site | Shape |
| --- | --- | --- | --- |
${all.map((s) => `| ${NUMBERS[s].n} | ${PHOTOS[s].caption} | ${PHOTOS[s].where} | ${PHOTOS[s].ratio} |`).join('\n')}

## How the pictures are cropped

Each frame on the site has a fixed shape, and some frames change shape on tablets and phones. Every prompt gives the shape to generate and every tighter crop it gets, with how much of the picture that crop keeps. Keep the main subject inside the middle half of the picture, a little off centre, so it survives every crop. Generate at the size given or larger; the script scales down and never up. If your tool only offers a few shapes, pick the given one; never generate square and stretch.

${pills.length} photos (${ns(pills)}) also appear as small rounded pills, a 3:2 centre crop with fully rounded ends, beside the words of the two moving strips. At that size only one bold, simple subject in the middle band of the picture reads, so each of those prompts names its word and asks for that; none of the pill photos has a person in it. Photo ${ns(texture)} is a plain texture laid faintly behind the dark restoration band.

## Rules for the edges

Every picture must run to all four edges: no white or coloured border, frame, mat, rounded corners, drop shadow, letterbox bars, vignette box, and nothing in the corners (no watermark, logo, sparkle or text). Never a photo of a printed or framed picture. Some generators stamp their own logo in a corner, and a prompt cannot remove it: regenerate with another tool, or ask me to have the photo script trim a plain border or corner as a safety net. Don't save a file with a stamp on it.

## Checking a result before you save it

Look at each photo at 100% zoom. Regenerate it if you see any readable letters, badges or plate characters, a face, extra or fused fingers, tools or car parts that melt into each other, a car with the wrong number of wheels or doors, repeated or mirrored objects, a waxy or plastic surface, or a border or stamp. In batches with the same car or the same building, check that it really is the same one.
`;

BATCHES.forEach((b, bi) => {
  const nums = b.slots.map((s) => NUMBERS[s].n);
  md += `\n# Batch ${bi + 1}: ${b.name} (${range(nums)})\n\n${b.note}\n`;
  for (const slot of b.slots) {
    const p = PHOTOS[slot], s = SCENES[slot], n = NUMBERS[slot];
    const crops = [...p.crops];
    if (p.pill && p.ratio !== '3:2') crops.push('3:2 pill');
    const cropLine = crops.length
      ? ` CROPS: on the site it is also cropped to ${crops.map((c) => `${c} (keeps ${keep(p.ratio, c)})`).join(' and ')}, so keep the subject inside that part, a little off centre.`
      : ' CROPS: the frame shows the whole picture; still keep the subject inside the middle half, a little off centre.';
    const pill = p.pill ? ` PILL: it also appears as a small rounded 3:2 pill (rounded ends cut the left and right edges) beside the word "${p.pill}" in a moving strip, so one bold, simple subject must read in the middle band at thumbnail size, with no small clutter around it and no people.` : '';
    const peopleLine = p.people
      ? ' PEOPLE: the person is seen from behind or from the side at a distance, or cropped at the shoulders; the face is never visible and never blurred, no one looks toward the camera, natural relaxed working posture, real work clothes with creases and grime.'
      : ' PEOPLE: no people, no hands, no figures in this photo.';
    md += `
## ${n.n}. ${p.caption}

File name: \`${n.file}\`
Used in: ${p.where}
Shape: ${p.ratio} ${orient(p.ratio)}, at least ${px(slot)}

Prompt: ${STYLE} SCENE: ${s.scene} BATCH LOOK (must match the other photos of batch ${bi + 1}, "${b.name}"): ${b.note} LIGHT: ${s.light} CAMERA: ${s.cam}, true optical depth of field and perspective for that lens. COMPOSITION: ${s.composition} Asymmetric, uneven and lived-in, with small real imperfections (something slightly crooked, an untidy corner, uneven light); nothing mirrored or perfectly centred. ${LOOK} ${REALISM}${peopleLine}${pill} EDGE TO EDGE: the photograph fills the whole canvas to all four edges, with no border, frame, rounded corners, watermark, logo or text anywhere. FORMAT: aspect ratio ${p.ratio} (${orient(p.ratio)}), at least ${px(slot)}, highest quality setting, sharp and noise-true at 100% zoom, no upscaling artefacts.${cropLine} Avoid: ${AVOID}.
`;
  }
});

fs.mkdirSync(path.join(ROOT, 'docs'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'docs', 'image-prompts.md'), md.replace(/[—–]/g, '-'));
console.log(`wrote docs/image-prompts.md (${all.length} prompts)`);
