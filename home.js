(window.sitePageModules ??= {}).home = function mountHome(signal) {
  const hero = document.querySelector('.home-hero');
  const carousel = window.mountHeroCarousel(hero, '.home-hero-background', signal, true);
  if (!carousel) return;

  /* 角色小人栏：拖拽移动 + 点击切换壁纸 + 随机按钮恢复自动播放 */
  const chars = hero.querySelectorAll('.hero-char');
  let drag = null;
  let suppressPointerClickFor = null;

  chars.forEach(char => {
    char.addEventListener('click', event => {
      if (event.detail !== 0 && suppressPointerClickFor === char) return;
      carousel.select(Number(char.dataset.slide));
    }, { signal });
    char.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary || drag) return;
      suppressPointerClickFor = null;
      const rect = char.getBoundingClientRect();
      drag = {
        char, pointerId: e.pointerId, moved: false,
        startX: e.clientX, startY: e.clientY,
        baseX: rect.left + (rect.width - char.offsetWidth) / 2,
        baseY: rect.top + (rect.height - char.offsetHeight) / 2,
      };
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
        const wasFocused = document.activeElement === char;
        document.body.appendChild(char);
        if (wasFocused) char.focus({ preventScroll: true });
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
    if (moved || canceled) suppressPointerClickFor = char;
  };
  document.addEventListener('pointerup', e => finishDrag(e), { signal });
  document.addEventListener('pointercancel', e => finishDrag(e, true), { signal });
  window.addEventListener('blur', () => finishDrag(null, true), { signal });

  // 随机按钮：恢复自动轮播并随机切一张
  const randomBtn = hero.querySelector('.hero-random-btn');
  randomBtn?.addEventListener('click', carousel.resumeRandom, { signal });

  signal.addEventListener('abort', () => {
    finishDrag(null, true);
    chars.forEach(char => {
      if (char.classList.contains('is-detached')) char.remove();
    });
  }, { once: true });
};
