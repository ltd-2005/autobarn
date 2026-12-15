Original photos, named as in docs/image-prompts.md (all 50 slots are filled).

New photos straight from the image generator go through `node scripts/import-photos.mjs <folder>` first:
it matches each file to its slot, trims white frames and crops off the generator's corner mark, keeping the
slot's shape. `scripts/make-photos.mjs` (runs before every build) then makes the AVIF/WebP/JPEG sizes.
