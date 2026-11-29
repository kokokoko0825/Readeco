/* global __dirname */
// Rebuild editable leaf poses from the unmodified Figma exports.
const fs = require('node:fs');
const path = require('node:path');
const directory = path.join(__dirname, '../public/images/logo-animation');
const numeric = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
const rootY = 322.335;

function splitLeaves(file, offsetY) {
  const text = fs.readFileSync(path.join(directory, file), 'utf8');
  const sprout = [...text.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)][3][1];
  const commands = sprout.match(/[A-Za-z][^A-Za-z]*/g);
  const normalize = (curve) => {
    let index = 0;
    return curve.replace(numeric, (value) => {
      const coordinate = Number(value) - (index++ % 2 ? offsetY : 0);
      return Number(coordinate.toFixed(3));
    });
  };
  return {
    right: `M469.5 ${rootY} L489.5 ${rootY} ${commands.slice(5, 10).map(normalize).join(' ')} L469.5 ${rootY} Z`,
    left: `M469.5 ${rootY} L466.5 262.835 ${commands.slice(10, 15).map(normalize).join(' ')} L469.5 ${rootY} Z`,
  };
}

function bendLeaf(source, side, { height = 1, width = 1, bend = 0 }) {
  const pivotX = side === 'right' ? 489.5 : 453.5;
  let index = 0;
  const coordinates = source.match(numeric).map(Number);
  return source.replace(numeric, () => {
    const i = index++;
    const x = coordinates[i - i % 2];
    const y = coordinates[i - i % 2 + 1];
    const weight = Math.max(0, Math.min(1, (rootY - y) / rootY));
    // The zero weight at the junction keeps every pose attached to the stem.
    return (i % 2 ? rootY + (y - rootY) * height
      : pivotX + (x - pivotX) * (1 + (width - 1) * weight) + bend * weight * weight).toFixed(3);
  });
}

const normal = splitLeaves('4.svg', 0);
const large = splitLeaves('3.svg', 33);
const poses = {
  normal: { source: normal, right: {}, left: {} },
  tuck: { source: normal, right: { height: .83, width: 1.06, bend: -32 }, left: { height: .82, width: 1.07, bend: 22 } },
  bloom: { source: large, right: { height: 1.04, width: 1.02, bend: 12 }, left: { height: 1.05, width: 1.02, bend: -12 } },
  'lean-left': { source: large, right: { height: .97, width: 1.03, bend: -38 }, left: { height: 1.01, bend: -25 } },
  'lean-right': { source: large, right: { height: 1.01, bend: 28 }, left: { height: .97, width: 1.03, bend: 32 } },
};

for (const [name, pose] of Object.entries(poses)) {
  const paths = ['right', 'left'].map((side) =>
    `  <path id="${side}" d="${bendLeaf(pose.source[side], side, pose[side])}" fill="#838A2D" stroke="#838A2D"/>`);
  fs.writeFileSync(path.join(directory, `leaves-${name}.svg`),
    `<svg xmlns="http://www.w3.org/2000/svg" width="940" height="957" viewBox="0 -80 940 957" fill="none">\n  <title>Readeco leaves: ${name}</title>\n${paths.join('\n')}\n</svg>\n`);
}
