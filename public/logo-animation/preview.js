import { duration, getLogoFrame, logoData } from "./motion.js";

// The stem grows first, then stays fixed while the leaves open and settle.
const original = document.querySelector('#original');
const svg = document.querySelector('#animation');
const status = document.querySelector('#status');
const replay = document.querySelector('#replay');
const pause = document.querySelector('#pause');
const loop = document.querySelector('#loop');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const ns = 'http://www.w3.org/2000/svg';
let frame;
let elapsed = 0;
let lastTime;
let playing = false;
let render;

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

function prepare() {
  function pathNode(data) {
    const node = document.createElementNS(ns, "path");
    for (const [name, value] of Object.entries(data)) node.setAttribute(name, value);
    return node;
  }
  const base = document.createElementNS(ns, "g");
  base.id = "fixed-book";
  for (const path of logoData.book) base.append(pathNode(path));
  const stem = pathNode(logoData.stem);
  stem.id = "fixed-stem";
  const leaves = document.createElementNS(ns, "g");
  leaves.id = "leaves";
  const right = pathNode({ d: logoData.poses.normal[0], fill: "#838A2D", stroke: "#838A2D" });
  const left = pathNode({ d: logoData.poses.normal[1], fill: "#838A2D", stroke: "#838A2D" });
  leaves.append(right, left);
  svg.append(base, leaves, stem);
  render = (time) => {
    const frame = getLogoFrame(time);
    original.style.opacity = String(frame.originalOpacity);
    svg.style.opacity = String(frame.motionOpacity);
    if (frame.stemTransform) stem.setAttribute("transform", frame.stemTransform);
    else stem.removeAttribute("transform");
    leaves.setAttribute("opacity", String(frame.leafOpacity));
    right.setAttribute("d", frame.rightPath);
    left.setAttribute("d", frame.leftPath);
    setStatus(frame.status);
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

try {
  prepare();
} catch {
  svg.style.visibility = 'hidden';
  original.style.opacity = '1';
  setStatus('ロゴを読み込めませんでした。ページを再読み込みしてください');
}
