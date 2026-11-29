import { logoData } from './logo-data.js';

export { logoData };
export const duration = 2000;
const leafDelay = 300;
const numeric = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
const clamp = (value) => Math.max(0, Math.min(1, value));
const progress = (time, start, end) => clamp((time - start) / (end - start));
const ease = (value) => value * value * (3 - 2 * value);
const poses = Object.values(logoData.poses).map((pair) => pair.map((d) => ({ d, values: d.match(numeric).map(Number) })));
const beats = [
  { at: 0, pose: 1 },
  { at: 100, pose: 1 },
  { at: 420, pose: 2, pop: true },
  { at: 650, pose: 3 },
  { at: 1010, pose: 4 },
  { at: 1440, pose: 0 },
];

/** @param {number} side @param {number} time @param {number} growth */
function leafPath(side, time, growth) {
  const localTime = Math.max(0, time - (side === 1 ? 60 : 0));
  const next = beats.findIndex((beat) => beat.at > localTime);
  if (next < 0) return poses[0][side].d;
  const from = beats[Math.max(0, next - 1)];
  const to = beats[next];
  const p = progress(localTime, from.at, to.at);
  const amount = to.pop ? 1 - Math.pow(1 - p, 4) : ease(p);
  const a = poses[from.pose][side].values;
  const b = poses[to.pose][side].values;
  const coordinates = a.map((value, i) => value + (b[i] - value) * amount);
  const rootY = 322.335;
  const rootX = side === 0 ? 489.5 : 453.5;
  let index = 0;
  return poses[0][side].d.replace(numeric, () => {
    const i = index++;
    const x = coordinates[i - i % 2];
    const y = coordinates[i - i % 2 + 1];
    // Preserve the full junction width, including the first visible bud.
    if (y >= rootY) return coordinates[i].toFixed(3);
    return (i % 2 ? rootY + (y - rootY) * growth
      : rootX + (x - rootX) * growth).toFixed(3);
  });
}

/** Shared, deterministic frame for React Native, web startup and preview.
 * @param {number} time Elapsed milliseconds.
 */
export function getLogoFrame(time) {
  const leafTime = time - leafDelay;
  const finish = ease(progress(time, 1800, duration));
  const stemGrowth = ease(progress(time, 0, leafDelay));
  const leafGrowth = 1 - Math.pow(1 - progress(leafTime, 0, 420), 3);
  return {
    originalOpacity: finish,
    motionOpacity: 1 - finish,
    stemTransform: stemGrowth < 1
      ? `translate(469.5 812.335) scale(1 ${stemGrowth}) translate(-469.5 -812.335)` : undefined,
    leafOpacity: leafTime < 0 ? 0 : 1,
    rightPath: leafPath(0, Math.max(0, leafTime), leafGrowth),
    leftPath: leafPath(1, Math.max(0, leafTime), leafGrowth),
    status: time < leafDelay ? 'すくっと、茎が伸びる' : leafTime < 100 ? 'きゅっと、ためて'
      : leafTime < 650 ? 'ぽんっと、ひらく' : leafTime < 1010 ? 'ぷるんと、ひと揺れ'
        : time < 1800 ? 'ふわっと、落ち着く' : 'いつものロゴへ',
  };
}
