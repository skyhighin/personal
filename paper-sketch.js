/* 撕纸线稿拼贴（torn-paper sketch）
 *
 * 把一张普通照片变成「米色纸张上同位置的墨线稿 + 撕开一道口子露出原彩照」的拼贴。
 * 参考效果：小红书 Vincent King《当token用不完的时候》—— 把旧照扔给 AI，得到全新的照片。
 *
 * 技术上全部在 canvas 里现算，不依赖任何预先生成的素材：
 *   1. 用 Sobel 边缘检测把原图变成"线稿"（自适应阈值 + 墨色渐变，按图源与尺寸分档缓存）。
 *   2. 用固定种子生成一条撕口轮廓（多谐波 + 多层高频毛边），同一张照片每次刷新形状一致。
 *   3. 纸张区域 = 整块矩形减去撕口（evenodd 裁剪），所以撕口里透出的是底下那张原彩照。
 *
 * 用法（标记驱动）：
 *   <figure class="paper-plate" data-paper-sketch>
 *     <img src="..." alt="..." data-paper-title="OUTWARD, SLOWLY" data-paper-place="PANTHEON / PARIS">
 *   </figure>
 *   <script src="paper-sketch.js" defer></script>
 * 不写 data-paper-title / data-paper-place 时，模块会退而用 figcaption 的文字当标题，再没有就留空。
 *
 * 大列表（相册一屏几十张）由三层防护兜住：IntersectionObserver 懒渲染、线稿分辨率按元素
 * 实际像素自适应、以及一帧只占 FRAME_BUDGET 毫秒的错峰队列。
 *
 * 脚本没跑起来、或者图片跨域导致 getImageData 失败时，页面上就是一张普通彩照，不会出现空白块。
 */
(function () {
  'use strict';

  const canUseCanvas = typeof HTMLCanvasElement !== 'undefined' && typeof document !== 'undefined';

  /* 可调参数：setOptions() 改这些；改 keepRatio 会清掉线稿缓存重新算。
     这组默认值是用户 2026-12-06 在实例页上自己拖出来的。 */
  const options = {
    keepRatio: 0.04,   // 线稿密度：只保留梯度最强的这一比例，越小线越少
    tearScale: 1.4,    // 撕口大小倍率
    jagScale: 2,       // 毛边强度倍率
    warmth: 0,         // 纸质冷暖：-1 偏冷灰，+1 偏琥珀
    inkDensity: 0.66   // 墨线压印强度
  };

  const INK_DARK = [33, 50, 63];
  const INK_LIGHT = [148, 183, 212];
  const FIBER_LIGHT = '#fdfaf1';
  const SEAM_DARK = 'rgba(94, 72, 46, .38)';

  /* 三种纸色：中性 / 偏暖 / 偏冷 */
  const PAPER_NEUTRAL = [[249, 244, 233], [241, 233, 214], [227, 216, 188]];
  const PAPER_WARM = [[251, 244, 227], [244, 231, 202], [230, 210, 165]];
  const PAPER_COOL = [[245, 243, 239], [233, 230, 223], [215, 212, 205]];

  /* 撕口落点预设：偏向边缘，让口子常常啃掉一角，更像真的撕开过 */
  const TEAR_SPOTS = [
    [0.30, 0.72], [0.72, 0.34], [0.34, 0.28], [0.70, 0.70],
    [0.50, 0.84], [0.84, 0.50], [0.18, 0.46], [0.50, 0.16],
    [0.62, 0.58], [0.38, 0.64], [0.26, 0.56], [0.68, 0.24]
  ];

  const NOISE_TILE = 128;
  /* 线稿按档缓存。档位跟着元素实际像素尺寸走 —— 150px 的缩略图没必要算 400px 的线稿，
     实测差 2~3 倍。240px 一档，最大 1200px。 */
  const SKETCH_STEP = 240;
  const SKETCH_MIN = 240;
  const SKETCH_MAX = 1200;
  const MAX_HOLE_SHARE = 0.42; // 撕口面积占整张纸的上限
  const LAZY_MARGIN = '500px'; // 提前这么多就开始算，滚到之前刚好画完
  const FRAME_BUDGET = 10;     // 每轮最多占用主线程的毫秒数，剩下的让给交互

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

  function mixChannel(a, b, t) {
    return Math.round(a + (b - a) * t);
  }

  function cssColor(rgb) {
    return 'rgb(' + rgb[0] + ' ' + rgb[1] + ' ' + rgb[2] + ')';
  }

  /* 按 warmth 在中性纸色和目标纸色之间插值 */
  function paperStops() {
    const warmth = Math.max(-1, Math.min(1, options.warmth));
    if (!warmth) return PAPER_NEUTRAL.map(cssColor);
    const target = warmth > 0 ? PAPER_WARM : PAPER_COOL;
    const t = Math.abs(warmth);
    return PAPER_NEUTRAL.map((base, i) => cssColor([
      mixChannel(base[0], target[i][0], t),
      mixChannel(base[1], target[i][1], t),
      mixChannel(base[2], target[i][2], t)
    ]));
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
          const base = yy * w;
          for (let dx = -1; dx <= 1; dx += 1) {
            const xx = x + dx;
            if (xx < 0 || xx >= w) continue;
            sum += src[base + xx];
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
    let a = new Float32Array(total);
    for (let i = 0, j = 0; i < total; i += 1, j += 4) {
      a[i] = (data[j] * 0.299 + data[j + 1] * 0.587 + data[j + 2] * 0.114) / 255;
    }

    /* 三遍盒式模糊 ≈ 一次高斯，先把照片的细颗粒抹掉，线才干净 */
    let b = new Float32Array(total);
    for (let pass = 0; pass < 3; pass += 1) {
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

    /* 自适应阈值：只留最强的 keepRatio 那部分梯度，避免细节照片糊成一团墨 */
    const budget = total * options.keepRatio;
    let acc = 0;
    let hi = 1;
    for (let bin = 256; bin >= 0; bin -= 1) {
      acc += hist[bin];
      if (acc > budget) { hi = bin / 256; break; }
    }
    hi = Math.max(hi, 0.035);
    const lo = hi * 0.42;
    const span = hi - lo;

    const out = ctx.createImageData(w, h);
    const od = out.data;
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const i = y * w + x;
        let t = (mag[i] - lo) / span;
        if (t <= 0.05) continue;
        if (t > 1) t = 1;

        /* 孤立噪点抑制：3×3 里至少还要有一个够强的邻居 */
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
    const bucket = Math.min(SKETCH_MAX, Math.max(SKETCH_MIN, Math.ceil(targetW / SKETCH_STEP) * SKETCH_STEP));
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

  /* 与 CSS 的 object-fit: cover 一致：等比放大到盖满，多出来的部分居中裁掉。
     线稿必须用同一套几何铺到纸上，否则和底层照片对不齐。 */
  function coverRect(iw, ih, W, H) {
    const scale = Math.max(W / iw, H / ih);
    const w = iw * scale;
    const h = ih * scale;
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }

  /* 撕口轮廓：多谐波决定大形，多层高频项决定毛边。
     约束：所有调制项之和必须留有余量，保证半径恒为正 —— 否则曲线会自交，
     在 evenodd 裁剪下裂成一片片零碎的照片补丁。 */
  function makeTearPoints(rnd, W, H) {
    const spot = TEAR_SPOTS[Math.floor(rnd() * TEAR_SPOTS.length)];
    const base = Math.min(W, H);
    const scale = options.tearScale;
    const rx = base * (0.28 + rnd() * 0.16) * scale;
    const ry = base * (0.28 + rnd() * 0.16) * scale;

    /* 大形：3~5 个低次谐波，振幅按次数递减 */
    const harmonics = [];
    const count = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < count; i += 1) {
      harmonics.push({ k: 1 + i + Math.floor(rnd() * 2), a: (0.06 + rnd() * 0.42) / (i + 1), p: rnd() * Math.PI * 2 });
    }
    /* 归一化：低次谐波总振幅压到 0.5 以内 */
    const harmonicSum = harmonics.reduce((sum, h) => sum + h.a, 0);
    if (harmonicSum > 0.5) {
      harmonics.forEach(h => { h.a *= 0.5 / harmonicSum; });
    }

    /* 毛边：四个八度，振幅随倍频递减，总和压到 0.16 以内 */
    const octaves = [0, 1, 2, 3].map(level => ({
      k: 13 + level * 17 + Math.floor(rnd() * 23),
      a: (0.016 + rnd() * 0.016) / Math.pow(2.1, level),
      p: rnd() * Math.PI * 2
    }));
    const octaveSum = octaves.reduce((sum, o) => sum + o.a, 0) * options.jagScale;
    if (octaveSum > 0.16) {
      octaves.forEach(o => { o.a *= 0.16 / octaveSum; });
    }

    /* 几处深一点的豁口，避免整条边均匀平等 */
    const notches = [];
    const notchCount = 2 + Math.floor(rnd() * 4);
    for (let i = 0; i < notchCount; i += 1) {
      notches.push({ at: rnd() * Math.PI * 2, width: 0.08 + rnd() * 0.25, depth: (0.03 + rnd() * 0.07) * options.jagScale });
    }
    const notchSum = notches.reduce((sum, n) => sum + n.depth, 0);
    if (notchSum > 0.2) {
      notches.forEach(n => { n.depth *= 0.2 / notchSum; });
    }

    const n = 640;
    const points = [];
    for (let i = 0; i < n; i += 1) {
      const theta = i / n * Math.PI * 2;
      let m = 1;
      for (let k = 0; k < harmonics.length; k += 1) {
        const h = harmonics[k];
        m += h.a * Math.sin(h.k * theta + h.p);
      }
      for (let k = 0; k < octaves.length; k += 1) {
        const o = octaves[k];
        m += o.a * Math.sin(o.k * theta + o.p);
      }
      for (let k = 0; k < notches.length; k += 1) {
        const notch = notches[k];
        let d = theta - notch.at;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        if (Math.abs(d) < notch.width) {
          m -= notch.depth * (1 - Math.abs(d) / notch.width) * (0.5 + 0.5 * Math.cos(d / notch.width * Math.PI));
        }
      }
      if (m < 0.34) m = 0.34;   // 半径永不为负：兜底防自交
      points.push([
        spot[0] * W + Math.cos(theta) * rx * m,
        spot[1] * H + Math.sin(theta) * ry * m
      ]);
    }

    /* 面积封顶：撕口最多吃掉整张纸的 MAX_HOLE_SHARE，多了就把整条曲线往落点收缩。
       曲线相对落点是星形的，按 k 收缩，面积按 k² 变。 */
    const area = Math.abs(shoelace(points));
    const cap = MAX_HOLE_SHARE * W * H;
    if (area > cap) {
      const k = Math.sqrt(cap / area);
      const cx = spot[0] * W;
      const cy = spot[1] * H;
      for (let i = 0; i < points.length; i += 1) {
        points[i][0] = cx + (points[i][0] - cx) * k;
        points[i][1] = cy + (points[i][1] - cy) * k;
      }
    }
    return points;
  }

  function shoelace(points) {
    let sum = 0;
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      const q = points[(i + 1) % points.length];
      sum += p[0] * q[1] - q[0] * p[1];
    }
    return sum / 2;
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

    const stops = paperStops();
    const grad = ctx.createLinearGradient(0, 0, W * 0.35, H);
    grad.addColorStop(0, stops[0]);
    grad.addColorStop(0.5, stops[1]);
    grad.addColorStop(1, stops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    /* 纸面不匀的色斑 */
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

    /* 纸纤维颗粒 */
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = ctx.createPattern(getNoiseTile(), 'repeat');
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    /* 2. 线稿压在纸面上（multiply 让墨和纸纤维咬在一起）
       关键：按 cover 几何铺，和底层 <img> 的 object-fit: cover 完全对齐 */
    if (ink) {
      const box = coverRect(ink.width, ink.height, W, H);
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = options.inkDensity;
      ctx.drawImage(ink, box.x, box.y, box.w, box.h);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    /* 3. 撕口内侧的阴影：被纸的裁剪吃掉一半，只剩内侧那道暗边 */
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    tracePath(ctx, points);
    ctx.clip('evenodd');
    ctx.beginPath();
    tracePath(ctx, points);
    ctx.lineWidth = Math.max(3, W * 0.02);
    ctx.strokeStyle = 'rgba(96, 72, 44, .11)';
    ctx.shadowColor = 'rgba(88, 62, 34, .30)';
    ctx.shadowBlur = Math.max(6, W * 0.028);
    ctx.stroke();

    ctx.restore();

    /* 4. 撕口的纤维毛边：压在纸和照片的交界上，像从纸里扯出来的茬 */
    paintFibers(ctx, points, W);

    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    tracePath(ctx, points);
    ctx.lineWidth = Math.max(0.8, W * 0.0012);
    ctx.strokeStyle = SEAM_DARK;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* 沿撕口撒一圈短纤维：真实撕开的纸边就是一层参差的纤维，不是一条光滑的线 */
  function paintFibers(ctx, points, W) {
    const rnd = makeRng(0x2c1b3d57);

    /* 底衬：一条若有若无的米白带，先把纸边"褪"出来 */
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    [
      { amp: 0.013, width: 0.0085, alpha: 0.32 },
      { amp: 0.007, width: 0.0048, alpha: 0.42 },
      { amp: 0.003, width: 0.0022, alpha: 0.32 }
    ].forEach(pass => {
      ctx.beginPath();
      tracePath(ctx, jitterPoints(points, rnd, W * pass.amp * options.jagScale));
      ctx.lineWidth = Math.max(1, W * pass.width);
      ctx.strokeStyle = FIBER_LIGHT;
      ctx.globalAlpha = pass.alpha;
      ctx.stroke();
    });

    /* 纤维丝：沿着边加密取样，每个点往外抻一根短线。
       长度必须收着 —— 抻太长就变成照片上的白划痕，不再是纸边毛茬。 */
    const lenScale = Math.min(1.6, Math.max(0.5, options.jagScale));
    const density = Math.round(Math.min(1100, Math.max(300, W * 1.6)));
    for (let i = 0; i < density; i += 1) {
      const index = Math.floor(rnd() * points.length);
      const p = points[index];
      const q = points[(index + 1) % points.length];
      let nx = -(q[1] - p[1]);
      let ny = q[0] - p[0];
      const norm = Math.hypot(nx, ny) || 1;
      nx /= norm;
      ny /= norm;
      const side = rnd() < 0.45 ? 1 : -1;   // 多数压回纸面，少数探进撕口
      const length = W * (0.002 + Math.pow(rnd(), 2.2) * 0.012) * lenScale;
      const skew = (rnd() - 0.5) * 0.9;
      const dark = rnd() < 0.3;
      ctx.beginPath();
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(
        p[0] + (nx * side + skew) * length,
        p[1] + (ny * side + skew) * length
      );
      ctx.lineWidth = Math.max(0.55, W * (0.0004 + rnd() * 0.0014));
      ctx.strokeStyle = dark ? 'rgba(108, 88, 60, .30)' : 'rgba(253, 250, 241, .70)';
      ctx.globalAlpha = 0.45 + rnd() * 0.5;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* ------------------------------------------------------------- 挂载 */

  /* 任务队列：一帧只占用 FRAME_BUDGET 毫秒，剩下的时间留给滚动和点击。
     相册一屏可能几十张，一口气算完会明显卡顿。 */
  const queue = [];
  let pumping = false;

  function pump() {
    pumping = false;
    const deadline = performance.now() + FRAME_BUDGET;
    for (;;) {
      const task = queue.shift();
      if (!task) return;
      try {
        task();
      } catch (error) {
        /* 单张算失败不影响其余纸片 */
      }
      if (!queue.length || performance.now() >= deadline) break;
    }
    if (queue.length) schedule();
  }

  function schedule() {
    if (pumping) return;
    pumping = true;
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(pump, { timeout: 200 });
    } else {
      setTimeout(pump, 0);
    }
  }

  function enqueue(task) {
    queue.push(task);
    schedule();
  }

  /* 同一张纸片在队列里最多排一次 */
  function requestRender(plate) {
    if (plate.__sketchQueued) return;
    plate.__sketchQueued = true;
    enqueue(() => {
      plate.__sketchQueued = false;
      if (!plate.isConnected) return;
      render(plate);
    });
  }

  /* 已经在文档里的纸片，元素被 replaceChildren 换掉后要断开观察器，否则会越积越多 */
  const tracked = new Set();
  function sweep() {
    tracked.forEach(plate => {
      if (plate.isConnected) return;
      tracked.delete(plate);
      if (plate.__sketchResize) plate.__sketchResize.disconnect();
      if (plate.__sketchIntersect) plate.__sketchIntersect.disconnect();
    });
  }

  function render(plate) {
    const img = plate.querySelector('img');
    const canvas = plate.__sketchCanvas;
    if (!img || !canvas) return;

    const box = plate.getBoundingClientRect();
    const cssW = Math.round(box.width);
    const cssH = Math.round(box.height);
    if (cssW < 2 || cssH < 2) {
      /* 版面还没算出来（元素刚插入、或父级还藏着），下一帧再试一次 */
      if (!plate.__sketchRetry) {
        plate.__sketchRetry = true;
        requestAnimationFrame(() => {
          plate.__sketchRetry = false;
          render(plate);
        });
      }
      return;
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(cssW * dpr);
    const H = Math.round(cssH * dpr);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    } else if (plate.__sketchSignature === W + 'x' + H) {
      return;   // 尺寸没变、也没被要求重画
    }
    plate.__sketchSignature = W + 'x' + H;

    const rnd = makeRng(plate.__sketchSeed);
    const points = makeTearPoints(rnd, W, H);
    plate.dataset.sketchLabel = labelPlacement(tearBounds(points, W, H));
    plate.__sketchPoints = points;

    paintPlate(canvas, plate.__sketchInk || null, points, W, H);
    plate.classList.add('is-painted');

    getSketch(img, W).then(ink => {
      if (!ink || canvas !== plate.__sketchCanvas) return;
      if (canvas.width !== W || canvas.height !== H) return;
      plate.__sketchInk = ink;
      paintPlate(canvas, ink, plate.__sketchPoints, W, H);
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
    label.hidden = !(title || place || fallback);
  }

  function enhance(el) {
    if (!canUseCanvas || !el || el.__sketchReady) return;
    const img = el.querySelector('img');
    if (!img) return;
    el.__sketchReady = true;

    const canvas = document.createElement('canvas');
    canvas.className = 'paper-plate__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    el.appendChild(canvas);
    el.__sketchCanvas = canvas;
    el.__sketchSeed = hash32(el.dataset.paperSeed || img.getAttribute('src') || 'plate');
    el.classList.add('is-sketch');

    ensureLabel(el, img);
    tracked.add(el);

    /* 懒渲染：滚到附近才开始算线稿。没轮到的纸片就是一张普通照片，
       不会出现空白块，也不会在打开相册的瞬间占满主线程。 */
    if (typeof IntersectionObserver === 'function') {
      el.__sketchIntersect = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          requestRender(el);
        });
      }, { rootMargin: LAZY_MARGIN });
      el.__sketchIntersect.observe(el);
    } else {
      requestRender(el);
    }

    if (typeof ResizeObserver === 'function') {
      el.__sketchResize = new ResizeObserver(() => {
        if (el.__sketchSignature) requestRender(el);
      });
      el.__sketchResize.observe(el);
    }

    if (!(img.complete && img.naturalWidth)) {
      img.addEventListener('load', () => requestRender(el), { once: true });
    }
  }

  /* 换一个撕口形状：种子变了，线稿缓存还能复用 */
  function reseed(el, seed) {
    if (!el) return;
    if (!el.__sketchReady) { enhance(el); return; }
    el.dataset.paperSeed = seed || ('reseed-' + Math.random().toString(36).slice(2));
    el.__sketchSeed = hash32(el.dataset.paperSeed);
    el.__sketchSignature = null;
    requestRender(el);
  }

  function setOptions(next) {
    if (!next) return;
    const needNewInk = 'keepRatio' in next;
    Object.assign(options, next);
    if (needNewInk) sketchCache.clear();
    document.querySelectorAll('[data-paper-sketch]').forEach(plate => {
      if (!plate.__sketchReady) return;
      if (needNewInk) plate.__sketchInk = null;
      plate.__sketchSignature = null;
      requestRender(plate);
    });
  }

  function mount(root) {
    sweep();
    const scope = root || document;
    const plates = scope.querySelectorAll('[data-paper-sketch]');
    plates.forEach(enhance);
    return plates.length;
  }

  window.PaperSketch = { mount, render, enhance, reseed, setOptions, options };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => mount(), { once: true });
  } else {
    mount();
  }
}());
