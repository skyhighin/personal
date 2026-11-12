(window.sitePageModules ??= {}).home = function mountHome(signal) {
  const slides = [
    'assets/backgrounds/home-01.jpg',
    'assets/backgrounds/home-02.jpg',
    'assets/backgrounds/home-03.jpg',
    'assets/backgrounds/home-04.jpg',
    'assets/backgrounds/home-05.jpg',
    'assets/backgrounds/home-06.jpg',
    'assets/backgrounds/home-07.jpg',
    'assets/backgrounds/home-08.png',
  ];
  const hero = document.querySelector('.home-hero');
  if (!hero || signal.aborted) return;
  const layers = hero.querySelectorAll('.home-hero-background');
  if (layers.length !== 2) return;

  const interval = 8000; // 每次动画结束后，等待下一张的时间（毫秒）
  const transitionDuration = parseFloat(getComputedStyle(hero).getPropertyValue('--slide-duration')) || 1200; // 动画时长由 home.css 控制，单位为毫秒
  let currentSlide = Math.floor(Math.random() * slides.length);
  let frontLayer = 0;
  let rotationTimer;
  let transitionTimer;
  let switching = true;
  let autoPlay = true;
  let pendingSlide = null;

  const schedule = () => {
    clearTimeout(rotationTimer);
    if (signal.aborted || document.hidden || switching) return;
    if (pendingSlide !== null) {
      const index = pendingSlide;
      pendingSlide = null;
      showSlide(index);
    } else if (autoPlay) {
      rotationTimer = window.setTimeout(showNext, interval);
    }
  };

  const preload = src => new Promise(resolve => {
    const image = new Image();
    image.onload = async () => {
      try { await image.decode(); } catch { /* The loaded image remains usable. */ }
      resolve(true);
    };
    image.onerror = () => resolve(false);
    image.src = src;
  });

  async function showInitial() {
    const start = currentSlide;
    for (let attempt = 0; attempt < slides.length; attempt += 1) {
      const index = (start + attempt) % slides.length;
      const loaded = await preload(slides[index]);
      if (signal.aborted) return;
      if (!loaded) continue;
      currentSlide = index;
      layers[0].style.backgroundImage = `url("${slides[index]}")`;
      layers[0].classList.add('is-entering');
      transitionTimer = window.setTimeout(() => {
        layers[0].classList.add('is-active');
        layers[0].classList.remove('is-entering');
        switching = false;
        schedule();
      }, transitionDuration + 50);
      return;
    }
    switching = false;
    schedule();
  }

  function showNext() {
    if (!switching && !document.hidden) showSlide((currentSlide + 1) % slides.length);
  }

  async function showSlide(index) {
    if (signal.aborted) return;
    if (switching) {
      pendingSlide = index;
      return;
    }
    switching = true;
    clearTimeout(rotationTimer);
    const loaded = await preload(slides[index]);
    if (signal.aborted) return;
    if (!loaded || document.hidden) {
      switching = false;
      schedule();
      return;
    }
    const incomingIndex = 1 - frontLayer;
    const incoming = layers[incomingIndex];
    const outgoing = layers[frontLayer];
    incoming.style.backgroundImage = `url("${slides[index]}")`;
    incoming.classList.remove('is-active', 'is-leaving');
    incoming.classList.add('is-entering');
    outgoing.classList.add('is-leaving');
    transitionTimer = window.setTimeout(() => {
      incoming.classList.add('is-active');
      incoming.classList.remove('is-entering');
      outgoing.classList.remove('is-active', 'is-leaving');
      frontLayer = incomingIndex;
      currentSlide = index;
      switching = false;
      schedule();
    }, transitionDuration + 50);
  }

  /* 角色小人栏：拖拽移动 + 点击切换壁纸 + 随机按钮恢复自动播放 */
  const chars = hero.querySelectorAll('.hero-char');
  let drag = null;

  chars.forEach(char => {
    char.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary || drag) return;
      const rect = char.getBoundingClientRect();
      drag = {
        char, pointerId: e.pointerId, moved: false,
        startX: e.clientX, startY: e.clientY,
        baseX: rect.left + (rect.width - char.offsetWidth) / 2,
        baseY: rect.top + (rect.height - char.offsetHeight) / 2,
      };
      e.preventDefault();
    }, { signal });
  });

  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.abs(dx) <= 4 && Math.abs(dy) <= 4) return;
    const char = drag.char;
    if (!drag.moved) {
      drag.moved = true;
      if (!char.classList.contains('is-detached')) {
        // 只在首次真正拖动时留占位，重复拖动和点击不会增加占位符。
        const placeholder = document.createElement('span');
        placeholder.className = 'hero-char-placeholder';
        placeholder.setAttribute('aria-hidden', 'true');
        placeholder.style.width = char.offsetWidth + 'px';
        placeholder.style.height = char.offsetHeight + 'px';
        placeholder.style.marginBottom = getComputedStyle(char).marginBottom;
        char.parentNode.insertBefore(placeholder, char);
        char.classList.add('is-detached');
        document.body.appendChild(char);
      }
      char.classList.add('dragging');
      char.setPointerCapture(e.pointerId);
    }
    // 视口坐标加滚动量转换为页面坐标，松开后自然随页面滚动。
    char.style.left = (drag.baseX + dx + window.scrollX) + 'px';
    char.style.top = (drag.baseY + dy + window.scrollY) + 'px';
  }, { signal });

  const finishDrag = (e, canceled = false) => {
    if (!drag || (e && e.pointerId !== drag.pointerId)) return;
    const { char, moved, pointerId } = drag;
    drag = null;
    if (char.hasPointerCapture(pointerId)) char.releasePointerCapture(pointerId);
    char.classList.remove('dragging');
    if (!moved && !canceled) {
      const index = parseInt(char.dataset.slide, 10);
      autoPlay = false;
      clearTimeout(rotationTimer);
      showSlide(index);
    }
  };
  document.addEventListener('pointerup', e => finishDrag(e), { signal });
  document.addEventListener('pointercancel', e => finishDrag(e, true), { signal });
  window.addEventListener('blur', () => finishDrag(null, true), { signal });

  // 随机按钮：恢复自动轮播并随机切一张
  const randomBtn = hero.querySelector('.hero-random-btn');
  if (randomBtn) {
    randomBtn.addEventListener('click', () => {
      autoPlay = true;
      let next;
      do { next = Math.floor(Math.random() * slides.length); } while (next === currentSlide && slides.length > 1);
      showSlide(next);
    }, { signal });
  }

  signal.addEventListener('abort', () => {
    clearTimeout(rotationTimer);
    clearTimeout(transitionTimer);
    finishDrag(null, true);
    chars.forEach(char => {
      if (char.classList.contains('is-detached')) char.remove();
    });
  }, { once: true });

  document.addEventListener('visibilitychange', schedule, { signal });
  showInitial();
};
