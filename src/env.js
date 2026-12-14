// One place for the device and preference flags every effect reads.
const params = new URLSearchParams(location.search);
const mq = (q) => matchMedia(q).matches;
const conn = navigator.connection || {};
export const reducedMotion = mq('(prefers-reduced-motion: reduce)') || params.has('still');
export const finePointer = mq('(hover: hover) and (pointer: fine)');
export const coarse = mq('(hover: none), (pointer: coarse)');
export const isPhone = mq('(max-width: 600px)');
export const wide = mq('(min-width: 1024px)');
export const saveData = !!conn.saveData;
export const slowNet = params.has('slow') || saveData || /2g|3g/.test(conn.effectiveType || '') || (conn.downlink > 0 && conn.downlink < 3);
// a guess, not a benchmark: deviceMemory is missing in Safari and Firefox
export const lowPower = coarse || isPhone || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || saveData;
export const fancyPointer = finePointer && wide && !reducedMotion;
export { params };
