const assert = require('node:assert/strict');
const { test } = require('node:test');

test('茎が完成してから葉が開き、2秒で元ロゴへ戻る', async () => {
  const { duration, getLogoFrame, logoData } = await import('../public/logo-animation/motion.js');
  assert.equal(duration, 2000);
  assert.equal(getLogoFrame(150).leafOpacity, 0);
  assert.match(getLogoFrame(150).stemTransform, /scale\(1 0.5\)/);
  assert.equal(getLogoFrame(300).stemTransform, undefined);
  assert.equal(getLogoFrame(720).leafOpacity, 1);
  assert.notEqual(getLogoFrame(720).rightPath, logoData.poses.normal[0]);
  const end = getLogoFrame(duration);
  assert.equal(end.originalOpacity, 1);
  assert.equal(end.motionOpacity, 0);
  assert.equal(end.rightPath, logoData.poses.normal[0]);
  assert.equal(end.leftPath, logoData.poses.normal[1]);
});

test('葉の成長中も接続部の幅を保ち、茎が動かない', async () => {
  const { getLogoFrame, duration } = await import('../public/logo-animation/motion.js');
  for (let time = 300; time <= duration; time += 16) {
    const frame = getLogoFrame(time);
    assert.equal(frame.stemTransform, undefined);
    assert.doesNotMatch(frame.rightPath + frame.leftPath, /NaN|Infinity/);
    const right = frame.rightPath.match(/-?\d*\.?\d+/g).map(Number);
    const left = frame.leftPath.match(/-?\d*\.?\d+/g).map(Number);
    assert.deepEqual(right.slice(2, 4), [489.5, 322.335]);
    assert.deepEqual(left.slice(-4, -2), [453.5, 322.335]);
  }
});
