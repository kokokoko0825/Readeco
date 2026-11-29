// The original Figma paths are kept in local SVGs. Only the leaves move.
const original = document.querySelector('#original');
const svg = document.querySelector('#animation');
const status = document.querySelector('#status');
const replay = document.querySelector('#replay');
const pause = document.querySelector('#pause');
const loop = document.querySelector('#loop');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const duration = 4800;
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
  const sources = await Promise.all([1, 2, 3, 4].map(async (number) => {
    const response = await fetch(`/images/logo-animation/${number}.svg`);
    if (!response.ok) throw new Error('SVG unavailable');
    const parsed = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
    if (parsed.documentElement.localName !== 'svg' || parsed.querySelector('parsererror')) {
      throw new Error('Invalid SVG');
    }
    return parsed.documentElement;
  }));
  const base = document.createElementNS(ns, 'g');
  for (const child of sources[0].children) base.append(child.cloneNode(true));
  svg.append(base);
  const stem = sources[1].children[3].cloneNode(true);
  const sprout = sources[3].children[3].cloneNode(true);
  stem.id = 'fixed-stem';
  const leafMotion = document.createElementNS(ns, 'g');
  leafMotion.id = 'leaves';
  const leafClip = document.createElementNS(ns, 'clipPath');
  leafClip.id = 'leaf-clip';
  const clipRect = document.createElementNS(ns, 'rect');
  clipRect.setAttribute('x', '0');
  clipRect.setAttribute('y', '-44');
  clipRect.setAttribute('width', '940');
  clipRect.setAttribute('height', '368');
  leafClip.append(clipRect);
  const leaves = document.createElementNS(ns, 'g');
  leaves.setAttribute('clip-path', 'url(#leaf-clip)');
  leaves.append(sprout);
  leafMotion.append(leaves);
  // Draw the fixed stem last so the join remains covered as the leaves sway.
  svg.append(leafClip, leafMotion, stem);

  // Animation3 includes a 33.5-unit top overflow; animate its origin too,
  // keeping its leaf junction fixed throughout the morph. The animated copy's
  // stem is clipped out; Animation2 supplies the completely static stem.
  const largePath = sources[2].children[3].getAttribute('d');
  const normalPath = sources[3].children[3].getAttribute('d');
  const numbers = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
  const large = largePath.match(numbers).map(Number);
  const normal = normalPath.match(numbers).map(Number);
  if (large.length !== normal.length || largePath.replace(numbers, '') !== normalPath.replace(numbers, '')) {
    throw new Error('Incompatible sprout paths');
  }
  function morph(amount) {
    let index = 0;
    return normalPath.replace(numbers, () => {
      const i = index++;
      return (large[i] + (normal[i] - large[i]) * amount).toFixed(3);
    });
  }
  render = (time) => {
    const disappear = ease(progress(time, 400, 740));
    const growth = ease(progress(time, 850, 2180));
    const settle = 1 - growth * (1 - ease(progress(time, 2350, 3650)));
    const finish = ease(progress(time, 3850, 4100));
    original.style.opacity = String(1 - disappear + finish);
    svg.style.opacity = String(disappear * (1 - finish));
    sprout.setAttribute('d', morph(settle));
    sprout.setAttribute('transform', `translate(0 ${-33.5 * (1 - settle)})`);
    // Pivot at the leaf junction. Nothing below it translates, scales or rotates.
    const breeze = progress(time, 2100, 3850);
    const angle = Math.sin(breeze * Math.PI * 3) * 2.2 * Math.sin(breeze * Math.PI) * (1 - breeze);
    leafMotion.setAttribute('transform', `translate(469.5 322.335) rotate(${angle}) translate(-469.5 -322.335)`);
    setStatus(time < 850 ? 'いつものロゴ' : time < 2180 ? '葉が伸びる' : time < 3850 ? 'ふわっと、ひと呼吸' : 'いつものロゴへ');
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
