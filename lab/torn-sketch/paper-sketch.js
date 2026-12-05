/* 撕纸线稿拼贴（torn-paper sketch）
 *
 * 把一张普通照片变成「米色纸张上同位置的墨线稿 + 撕开一道口子露出原彩照」的拼贴。
 * 参考效果：小红书 Vincent King《当token用不完的时候》—— 把旧照扔给 AI，得到全新的照片。
 *
 * 技术上全部在 canvas 里现算，不依赖任何预先生成的素材：
 *   1. 用 Sobel 边缘检测把原图变成"线稿"（自适应阈值 + 墨色渐变，缓存按图源复用）。
 *   2. 用固定种子生成一条撕口轮廓（多谐波 + 高频毛边），同一张照片每次刷新形状一致。
 *   3. 纸张区域 = 整块矩形减去撕口（evenodd），所以撕口里透出的是底下那张原彩照。
 *
 * 用法（标记驱动，零 API 调用也能用）：
 *   <figure class="paper-plate" data-paper-sketch>
 *     <img src="..." alt="..." data-paper-title="OUTWARD, SLOWLY" data-paper-place="PANTHEON / PARIS">
 *   </figure>
 *   <script src="paper-sketch.js" defer></script>
 * 不写 data-paper-title / data-paper-place 时，模块会自己找 figcaption 里的文字当标题，找不到就留空。
 *
 * 在支持 canvas 的环境里，标签文字用 DOM 渲染（便于字体与无障碍）；脚本没跑起来时页面上就是一张普通彩照。
 */
(function () {
  'use strict';

  const INK_DARK = [33, 50, 63];
  const INK_LIGHT = [148, 183, 212];
  const FIBER_LIGHT = '#fdfaf1';
  const SEAM_DARK = 'rgba(94, 72, 46, .38)';

  /* 撕口落点预设：偏向边缘，让口子常常啃掉一角，更像真的撕开过 */
  const TEAR_SPOTS = [
    [0.30, 0.72], [0.72, 0.34], [0.34, 0.28], [0.70, 0.70],
    [0.50, 0.84], [0.84, 0.50], [0.18, 0.46], [0.50, 0.16],
    [0.62, 0.58], [0.38, 0.64], [0.26, 0.56], [0.68, 0.24]
  ];

  const NOISE_TILE = 128;
  const SKETCH_BUCKET = 400;   // 线稿按 400px 分档缓存
  const SKETCH_MAX = 1600;

  const isCanvasNativeHeight = typeof HTMLCanvasElement !== 'undefined';

  /* ------------------------------------------------------------------ 随机 */

  function hash32(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeRng(seed) {
    let a = seed >>> 0;
    return function next() {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------ 线稿生成 */

  const sketchCache = new Map();

  function boxBlur(src, dst, w, h) {
    for (let y = 0; y < h; y += 1) {
      const row = y * w;
      for (let x = 0; x < w; x += 1) {
        let sum = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy += 1) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -1; dx <= 1; dx += 1) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            sum += src[yy * w + xx];
            count += 1;
          }
        }
        dst[row + x] = sum / count;
      }
    }
  }

  function buildSketch(img, targetW) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    if (!iw || !ih) return null;

    const w = Math.max(4, Math.round(targetW));
    const h = Math.max(4, Math.round(targetW * ih / iw));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, w, h);
    let source;
    try {
      source = ctx.getImageData(0, 0, w, h);
    } catch (error) {
      return null;   // 跨域图片会污染画布，此时保持原照降级
    }

    const total = w * h;
    const data = source.data;
    const grayA = new Float32Array(total);
    for (let i = 0, j = 0; i < total; i += 1, j += 4) {
      grayA[i] = (data[j] * 0.299 + data[j + 1] * 0.587 + data[j + 2] * 0.114) / 255;
    }

    let a = grayA;
    let b = new Float32Array(total);
    for (let pass = 0; pass < 2; pass += 1) {
      boxBlur(a, b, w, h);
      const swap = a;
      a = b;
      b = swap;
    }
    const gray = a;

    /* Sobel：梯度模长归一化到 0..1（除以 4 覆盖绝大多数情况） */
    const mag = new Float32Array(total);
    const hist = new Uint32Array(257);
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const i = y * w + x;
        const tl = gray[i - w - 1];
        const tc = gray[i - w];
        const tr = gray[i - w + 1];
        const ml = gray[i - 1];
        const mr = gray[i + 1];
        const bl = gray[i + w - 1];
        const bc = gray[i + w];
        const br = gray[i + w + 1];
        const gx = (tr + 2 * mr + br) - (tl + 2 * ml + bl);
        const gy = (bl + 2 * bc + br) - (tl + 2 * tc + tr);
        let m = Math.sqrt(gx * gx + gy * gy) / 4;
        if (m > 1) m = 1;
        mag[i] = m;
        hist[(m * 256) | 0] += 1;
      }
    }

    /* 自适应阈值：只保留最强的约 5% 梯度，避免细节照片变成一团墨 */
    const keepRatio = 0.05;
    const budget = total * keepRatio;
    let acc = 0;
    let hi = 1;
    for (let bin = 256; bin >= 0; bin -= 1) {
      acc += hist[bin];
      if (acc > budget) { hi = bin / 256; break; }
    }
    hi = Math.max(hi, 0.035);
    const lo = hi * 0.42;

    const out = ctx.createImageData(w, h);
    const od = out.data;
    const span = hi - lo;
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const i = y * w + x;
        let t = (mag[i] - lo) / span;
        if (t <= 0.05) continue;
        if (t > 1) t = 1;

        /* 孤立噪点抑制：3x3 内至少还要有一个够强的邻居 */
        let support = 0;
        if (mag[i - w] > lo) support += 1;
        if (mag[i + w] > lo) support += 1;
        if (mag[i - 1] > lo) support += 1;
        if (mag[i + 1] > lo) support += 1;
        if (support < 2) continue;

        /* 笔触抖动：让线有浓淡变化，不像机器描边 */
        const wobble = 0.74 + 0.26 * Math.abs(Math.sin(i * 0.00037 + (i % w) * 0.021));
        const shaped = Math.pow(t, 0.78) * wobble;
        const j = i * 4;
        od[j] = INK_LIGHT[0] + (INK_DARK[0] - INK_LIGHT[0]) * shaped;
        od[j + 1] = INK_LIGHT[1] + (INK_DARK[1] - INK_LIGHT[1]) * shaped;
        od[j + 2] = INK_LIGHT[2] + (INK_DARK[2] - INK_LIGHT[2]) * shaped;
        od[j + 3] = Math.min(255, shaped * 300);
      }
    }

    const ink = document.createElement('canvas');
    ink.width = w;
    ink.height = h;
    ink.getContext('2d').putImageData(out, 0, 0);
    return ink;
  }

  function getSketch(img, targetW) {
    const bucket = Math.min(SKETCH_MAX, Math.max(SKETCH_BUCKET, Math.ceil(targetW / SKETCH_BUCKET) * SKETCH_BUCKET));
    const key = (img.currentSrc || img.src) + '|' + bucket;
    if (sketchCache.has(key)) return sketchCache.get(key);
    const promise = Promise.resolve()
      .then(() => (img.decode ? img.decode().catch(() => {}) : undefined))
      .then(() => buildSketch(img, bucket))
      .catch(() => null);
    sketchCache.set(key, promise);
    return promise;
  }

  /* --------------------------------------------------------------- 纸张 */

  let noiseTile = null;
  function getNoiseTile() {
    if (noiseTile) return noiseTile;
    const canvas = document.createElement('canvas');
    canvas.width = NOISE_TILE;
    canvas.height = NOISE_TILE;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(NOISE_TILE, NOISE_TILE);
    const rnd = makeRng(0x9e3779b9);
    for (let i = 0; i < NOISE_TILE * NOISE_TILE; i += 1) {
      const v = Math.round(128 + (rnd() - 0.5) * 84);
      image.data[i * 4] = v;
      image.data[i * 4 + 1] = v;
      image.data[i * 4 + 2] = v;
      image.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    noiseTile = canvas;
    return canvas;
  }

  /* ------------------------------------------------------------- 几何 */

  function coverRect(iw, ih, W, H) {
    const scale = Math.max(W / iw, H / ih);
    const w = iw * scale;
    const h = ih * scale;
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }

  /* 撕口轮廓：多谐波决定大形，高频项决定毛边 */
  function makeTearPoints(rnd, W, H) {
    const spot = TEAR_SPOTS[Math.floor(rnd() * TEAR_SPOTS.length)];
    const base = Math.min(W, H);
    const rx = base * (0.34 + rnd() * 0.28);
    const ry = base * (0.34 + rnd() * 0.28);
    const harmonics = [];
    const count = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < count; i += 1) {
      harmonics.push({
        k: 1 + i + Math.floor(rnd() * 2),
        a: (0.06 + rnd() * 0.42) / (i + 1),
        p: rnd() * Math.PI * 2
      });
    }
    const jagAmp = 0.012 + rnd() * 0.022;
    const jagFreq = 15 + Math.floor(rnd() * 26);
    const jagPhase = rnd() * Math.PI * 2;
    const secondFreq = jagFreq + 7 + Math.floor(rnd() * 17);
    const secondPhase = rnd() * Math.PI * 2;

    const n = 260;
    const points = [];
    for (let i = 0; i < n; i += 1) {
      const theta = i / n * Math.PI * 2;
      let m = 1;
      for (let k = 0; k < harmonics.length; k += 1) {
        const h = harmonics[k];
        m += h.a * Math.sin(h.k * theta + h.p);
      }
      m += jagAmp * Math.sin(jagFreq * theta + jagPhase);
      m += jagAmp * 0.5 * Math.sin(secondFreq * theta + secondPhase);
      points.push([
        spot[0] * W + Math.cos(theta) * rx * m,
        spot[1] * H + Math.sin(theta) * ry * m
      ]);
    }
    return points;
  }

  function tracePath(ctx, points) {
    const n = points.length;
    const last = points[n - 1];
    const first = points[0];
    ctx.moveTo((last[0] + first[0]) / 2, (last[1] + first[1]) / 2);
    for (let i = 0; i < n; i += 1) {
      const p = points[i];
      const q = points[(i + 1) % n];
      ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.closePath();
  }

  function jitterPoints(points, rnd, amp) {
    return points.map(([x, y]) => [x + (rnd() - 0.5) * amp, y + (rnd() - 0.5) * amp]);
  }

  function tearBounds(points, W, H) {
    let minX = W;
    let maxX = 0;
    let minY = H;
    let maxY = 0;
    points.forEach(([x, y]) => {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    });
    return {
      minX: Math.max(0, minX) / W,
      maxX: Math.min(W, maxX) / W,
      minY: Math.max(0, minY) / H,
      maxY: Math.min(H, maxY) / H,
      cx: ((minX + maxX) / 2) / W,
      cy: ((minY + maxY) / 2) / H
    };
  }

  /* 撕口在哪半边，标签就躲到对面 */
  function labelPlacement(bounds) {
    const horizontal = bounds.cx < 0.5 ? 'r' : 'l';
    const vertical = bounds.cy > 0.5 ? 't' : 'b';
    return vertical + horizontal;
  }

  /* ------------------------------------------------------------- 绘制 */

  function paintPlate(canvas, ink, points, W, H) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);

    /* 1. 纸张（整块减去撕口） */
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    tracePath(ctx, points);
    ctx.clip('evenodd');

    const grad = ctx.createLinearGradient(0, 0, W * 0.35, H);
    grad.addColorStop(0, '#f9f4e9');
    grad.addColorStop(0.5, '#f1e9d6');
    grad.addColorStop(1, '#e3d8bc');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const rnd = makeRng(0x51ed2701);
    for (let i = 0; i < 30; i += 1) {
      const cx = rnd() * W;
      const cy = rnd() * H;
      const r = (0.12 + rnd() * 0.34) * Math.min(W, H);
      const blot = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      blot.addColorStop(0, 'rgba(198, 176, 132, ' + (0.03 + rnd() * 0.05).toFixed(3) + ')');
      blot.addColorStop(1, 'rgba(198, 176, 132, 0)');
      ctx.fillStyle = blot;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = ctx.createPattern(getNoiseTile(), 'repeat');
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    /* 2. 线稿压在纸面上（multiply 让墨和纸的纤维咬在一起） */
    if (ink) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.82;
      ctx.drawImage(ink, 0, 0, W, H);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    /* 3. 撕口内侧的阴影：只在纸的内侧可见 */
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    tracePath(ctx, points);
    ctx.clip('evenodd');
    ctx.beginPath();
    tracePath(ctx, points);
    ctx.lineWidth = Math.max(3, W * 0.02);
    ctx.strokeStyle = 'rgba(96, 72, 44, .16)';
    ctx.shadowColor = 'rgba(88, 62, 34, .42)';
    ctx.shadowBlur = Math.max(6, W * 0.022);
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    /* 4. 撕口的纤维毛边：压在纸和照片的交界上 */
    const fiberRnd = makeRng(0x2c1b3d57);
    const passes = [
      { amp: W * 0.014, width: Math.max(2.4, W * 0.0055), alpha: 0.34, color: FIBER_LIGHT },
      { amp: W * 0.008, width: Math.max(1.5, W * 0.0032), alpha: 0.42, color: FIBER_LIGHT },
      { amp: W * 0.004, width: Math.max(1, W * 0.0016), alpha: 0.3, color: FIBER_LIGHT }
    ];
    passes.forEach(pass => {
      ctx.beginPath();
      tracePath(ctx, jitterPoints(points, fiberRnd, pass.amp));
      ctx.lineWidth = pass.width;
      ctx.strokeStyle = pass.color;
      ctx.globalAlpha = pass.alpha;
      ctx.lineJoin = 'round';
      ctx.stroke();
    });

    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    tracePath(ctx, points);
    ctx.lineWidth = Math.max(0.8, W * 0.0012);
    ctx.strokeStyle = SEAM_DARK;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------- 挂载 */

  function render(plate) {
    const img = plate.querySelector('img');
    const canvas = plate.__sketchCanvas;
    if (!img || !canvas) return;

    const box = plate.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(box.width));
    const cssH = Math.max(1, Math.round(box.height));
    if (!cssW || !cssH) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(cssW * dpr);
    const H = Math.round(cssH * dpr);
    const signature = W + 'x' + H;
    if (plate.__sketchSignature === signature && canvas.width === W && canvas.height === H) return;
    plate.__sketchSignature = signature;

    canvas.width = W;
    canvas.height = H;

    const rnd = makeRng(plate.__sketchSeed);
    const points = makeTearPoints(rnd, W, H);
    plate.dataset.sketchLabel = labelPlacement(tearBounds(points, W, H));

    plate.__sketchPoints = points;
    paintPlate(canvas, plate.__sketchInk || null, points, W, H);

    getSketch(img, W).then(ink => {
      if (!ink || canvas !== plate.__sketchCanvas) return;
      if (canvas.width !== W || canvas.height !== H) return;
      plate.__sketchInk = ink;
      paintPlate(canvas, ink, plate.__sketchPoints, W, H);
      plate.classList.add('is-painted');
    }).catch(() => {
      plate.classList.add('is-painted');
    });
  }

  function ensureLabel(plate, img) {
    let label = plate.querySelector('.paper-plate__label');
    if (!label) {
      label = document.createElement('span');
      label.className = 'paper-plate__label';
      label.setAttribute('aria-hidden', 'true');
      label.innerHTML = '<em></em><small></small>';
      plate.appendChild(label);
    }
    const title = img.dataset.paperTitle || plate.dataset.paperTitle || '';
    const place = img.dataset.paperPlace || plate.dataset.paperPlace || '';
    const caption = plate.querySelector('figcaption');
    const fallback = caption ? caption.textContent.trim() : '';
    label.querySelector('em').textContent = title || fallback;
    label.querySelector('small').textContent = place;
    label.hidden = !(title || place);
  }

  function enhance(el) {
    if (!isCanvasNativeHeight || !el || el.__sketchReady) return;
    const img = el.querySelector('img');
    if (!img) return;
    el.__sketchReady = true;

    const canvas = document.createElement('canvas');
    canvas.className = 'paper-plate__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    el.appendChild(canvas);
    el.__sketchCanvas = canvas;
    el.__sketchSeed = hash32(el.dataset.paperSeed || img.getAttribute('src') || String(Math.random()));
    el.classList.add('is-sketch');

    ensureLabel(el, img);

    if (typeof ResizeObserver === 'function') {
      const observer = new ResizeObserver(() => render(el));
      observer.observe(el);
      el.__sketchObserver = observer;
    } else {
      window.addEventListener('resize', () => render(el), { passive: true });
    }

    if (img.complete && img.naturalWidth) {
      render(el);
    } else {
      img.addEventListener('load', () => render(el), { once: true });
    }
  }

  function mount(root) {
    const scope = root || document;
    const plates = scope.querySelectorAll('[data-paper-sketch]');
    plates.forEach(enhance);
    return plates.length;
  }

  window.PaperSketch = { mount, render, enhance };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mount(), { once: true });
  } else {
    mount();
  }
}());
