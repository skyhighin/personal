(window.sitePageModules ??= {}).readingProgress = function mountReadingProgress(signal) {
  const button = document.querySelector('.reading-progress');
  if (!button) return;

  const label = button.querySelector('.reading-progress-value');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.site-header');
  const courseOverview = document.querySelector('.course-overview');
  const courseSummary = courseOverview?.querySelector('summary');
  let frame = 0;
  let stickyTop = 84;

  const courseIsPinned = () => {
    if (!courseOverview?.open || !courseSummary) return false;
    const bounds = courseOverview.getBoundingClientRect();
    return bounds.top < stickyTop && bounds.bottom > stickyTop + courseSummary.offsetHeight;
  };

  const update = () => {
    frame = 0;
    if (header && courseSummary) {
      const nextTop = Math.ceil(header.getBoundingClientRect().bottom + 8);
      if (nextTop !== stickyTop) {
        stickyTop = nextTop;
        courseSummary.style.setProperty('--course-sticky-top', `${stickyTop}px`);
      }
      courseSummary.classList.toggle('is-stuck', courseIsPinned());
    }
    const scrollable = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const percent = scrollable ? Math.min(100, Math.round(window.scrollY / scrollable * 100)) : 100;
    button.style.setProperty('--progress-angle', `${percent * 3.6}deg`);
    button.setAttribute('aria-label', `返回顶部，阅读进度 ${percent}%`);
    label.textContent = `${percent}%`;
    button.hidden = scrollable === 0 || window.scrollY < 240;
  };

  const schedule = () => {
    if (!frame && !signal.aborted) frame = window.requestAnimationFrame(update);
  };

  button.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
  }, { signal });
  window.addEventListener('scroll', schedule, { passive: true, signal });
  window.addEventListener('resize', schedule, { signal });
  const observer = header && window.ResizeObserver ? new ResizeObserver(schedule) : null;
  observer?.observe(header);
  signal.addEventListener('abort', () => {
    observer?.disconnect();
    window.cancelAnimationFrame(frame);
  }, { once: true });
  courseSummary?.addEventListener('click', event => {
    if (!courseIsPinned()) return;
    event.preventDefault();
    const target = window.scrollY + courseOverview.getBoundingClientRect().top - stickyTop;
    courseOverview.open = false;
    window.scrollTo({ top: Math.max(0, target), behavior: 'instant' });
    schedule();
  }, { signal });
  document.querySelectorAll('.course-overview, .grade-group').forEach(details => {
    details.addEventListener('toggle', schedule, { signal });
  });
  schedule();
};
