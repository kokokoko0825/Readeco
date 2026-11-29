// The stem grows first, then stays fixed while the leaves open and settle.
const original = document.querySelector('#original');
const svg = document.querySelector('#animation');
const status = document.querySelector('#status');
const replay = document.querySelector('#replay');
const pause = document.querySelector('#pause');
const loop = document.querySelector('#loop');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const leafDelay = 550;
const duration = 4800 + leafDelay;
const ns = 'http://www.w3.org/2000/svg';
let frame;
let elapsed = 0;
let lastTime;
let playing = false;
let render;

const clamp = (value) => Math.max(0, Math.min(1, value));
const progress = (time, start, end) => clamp((time - start) / (end - start));
const ease = (value) => value * value * (3 - 2 * value);

function setStatus(text) {
  if (status.textContent !== text) status.textContent = text;
}

function setPlaying(value) {
  playing = value;
  pause.textContent = value ? '一時停止' : '再開';
  lastTime = undefined;
  cancelAnimationFrame(frame);
  if (value) frame = requestAnimationFrame(tick);
}

function tick(time) {
  if (document.hidden) {
    lastTime = undefined;
    frame = requestAnimationFrame(tick);
    return;
  }
  if (lastTime !== undefined) elapsed += time - lastTime;
  lastTime = time;
  render(Math.min(elapsed, duration));
  if (elapsed >= duration) {
    if (loop.checked && !reducedMotion.matches) {
      elapsed = 0;
    } else {
      setPlaying(false);
      pause.disabled = true;
      return;
    }
  }
  frame = requestAnimationFrame(tick);
}

function restart() {
  elapsed = 0;
  render(0);
  pause.disabled = false;
  setPlaying(true);
}

async function prepare() {
  // Each response is checked before parsing so an SPA fallback cannot become a logo.
  const poseNames = ["normal", "tuck", "bloom", "lean-left", "lean-right"];
  const files = ["1", "2", ...poseNames.map((name) => `leaves-${name}`)];
  const sources = await Promise.all(files.map(async (file) => {
    const response = await fetch(`/images/logo-animation/${file}.svg`);
    if (!response.ok) throw new Error("SVG unavailable");
    const parsed = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
    if (parsed.documentElement.localName !== "svg" || parsed.querySelector("parsererror")) {
      throw new Error("Invalid SVG");
    }
    return parsed.documentElement;
  }));
  const base = document.createElementNS(ns, "g");
  base.id = "fixed-book";
  for (const child of sources[0].children) base.append(child.cloneNode(true));
  const stem = sources[1].children[3].cloneNode(true);
  stem.id = "fixed-stem";
  const leaves = document.createElementNS(ns, "g");
  leaves.id = "leaves";
  svg.append(base, leaves, stem);

  // Each SVG is an editable pose with matching paths. Their roots never move.
  const numeric = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
  const paths = {};
  const poses = {};
  for (const side of ["right", "left"]) {
    paths[side] = sources[2].querySelector(`#${side}`).cloneNode(true);
    leaves.append(paths[side]);
    poses[side] = poseNames.map((name, i) => {
      const d = sources[i + 2].querySelector(`#${side}`).getAttribute("d");
      return { name, d, values: d.match(numeric).map(Number) };
    });
    const template = poses[side][0].d.replace(numeric, "");
    if (poses[side].some((pose) => pose.d.replace(numeric, "") !== template)) {
      throw new Error("Incompatible leaf poses");
    }
  }
  const beats = [
    { at: 0, pose: 0 },
    { at: 520, pose: 0 },
    { at: 760, pose: 1 }, // a little anticipation: curl in before opening
    { at: 820, pose: 1 },
    { at: 1160, pose: 2, pop: true },
    { at: 1410, pose: 3 },
    { at: 1720, pose: 4 },
    { at: 2100, pose: 2 },
    { at: 2650, pose: 3 },
    { at: 3450, pose: 0 },
  ];
  function animateLeaf(side, time, growth) {
    const localTime = Math.max(0, time - (side === "left" ? 110 : 0));
    const next = beats.findIndex((beat) => beat.at > localTime);
    if (next < 0) {
      paths[side].setAttribute("d", poses[side][0].d);
      return;
    }
    const from = beats[Math.max(0, next - 1)];
    const to = beats[next];
    const p = progress(localTime, from.at, to.at);
    const amount = to.pop ? 1 - Math.pow(1 - p, 4) : ease(p);
    const a = poses[side][from.pose].values;
    const b = poses[side][to.pose].values;
    const coordinates = a.map((value, i) => value + (b[i] - value) * amount);
    const rootY = 322.335;
    const rootX = side === "right" ? 489.5 : 453.5;
    let index = 0;
    paths[side].setAttribute("d", poses[side][0].d.replace(numeric, () => {
      const i = index++;
      const x = coordinates[i - i % 2];
      const y = coordinates[i - i % 2 + 1];
      // Keep the entire junction at its original width. Each leaf grows from
      // its own outer stem edge, rather than narrowing the shared stem.
      if (y >= rootY) return coordinates[i].toFixed(3);
      return (i % 2 ? rootY + (y - rootY) * growth
        : rootX + (x - rootX) * growth).toFixed(3);
    }));
  }
  render = (time) => {
    const enter = ease(progress(time, 200, 380));
    const leafTime = time - leafDelay;
    const finish = ease(progress(leafTime, 3780, 4020));
    original.style.opacity = String(1 - enter + finish);
    svg.style.opacity = String(enter * (1 - finish));
    const stemGrowth = ease(progress(time, 420, 1070));
    stem.setAttribute("opacity", String(ease(progress(time, 420, 480))));
    if (stemGrowth < 1) {
      stem.setAttribute("transform", `translate(469.5 812.335) scale(1 ${stemGrowth}) translate(-469.5 -812.335)`);
    } else stem.removeAttribute("transform");
    // The bud appears only after the stem reaches its full height.
    const leafGrowth = 1 - Math.pow(1 - progress(leafTime, 520, 1160), 3);
    // Grow continuously from zero height, keeping the joint fully opaque so
    // neither a narrow shoulder nor a lighter seam appears above the stem.
    leaves.setAttribute("opacity", leafTime < 520 ? "0" : "1");
    animateLeaf("right", Math.max(0, leafTime), leafGrowth);
    animateLeaf("left", Math.max(0, leafTime), leafGrowth);
    setStatus(time < 420 ? "いつものロゴ" : time < 1070 ? "すくっと、茎が伸びる" : leafTime < 930 ? "きゅっと、ためて" : leafTime < 1410 ? "ぽんっと、ひらく" : leafTime < 2350 ? "ぷるんと、ひと揺れ" : leafTime < 3780 ? "ふわっと、落ち着く" : "いつものロゴへ");
  };
  svg.style.visibility = 'visible';
  replay.disabled = false;
  replay.addEventListener('click', restart);
  pause.addEventListener('click', () => setPlaying(!playing));
  loop.addEventListener('change', () => { if (loop.checked && elapsed >= duration) restart(); });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      setPlaying(false);
      render(duration);
      elapsed = duration;
      pause.disabled = true;
      setStatus('動きを減らす設定中です。再生ボタンで確認できます');
    }
  });
  document.addEventListener('visibilitychange', () => {
    // Time spent in a background tab must not skip the animation on return.
    if (document.hidden) lastTime = undefined;
  });
  if (reducedMotion.matches) {
    render(duration);
    elapsed = duration;
    setStatus('動きを減らす設定中です。再生ボタンで確認できます');
  } else restart();
}

prepare().catch(() => {
  svg.style.visibility = 'hidden';
  original.style.opacity = '1';
  setStatus('ロゴを読み込めませんでした。ページを再読み込みしてください');
});
