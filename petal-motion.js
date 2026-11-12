(() => {
  const layer = document.querySelector('.hero-drift');
  if (!layer) return;

  // The same 36 petals appear on every page. A shared clock resumes each
  // petal's independent fall, spin, sway, and speed changes after navigation.
  const now = Date.now();
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const petals = [...layer.children];
  // Final values selected from the temporary 0–10 petal controls.
  const settings = { opacity: 10, curve: 5, speed: 10 };
  const pathPoints = [
    ['--path-125', .125], ['--path-250', .25], ['--path-375', .375],
    ['--path-500', .5], ['--path-625', .625], ['--path-750', .75],
    ['--path-875', .875],
  ];

  const applySettings = () => {
    for (const [index, petal] of petals.entries()) {
      const ordinal = index + 1;
      const depth = ordinal % 5 === 0 ? 1
        : ordinal % 3 === 2 ? -1
          : ((index * 7) % 9 - 4) / 10;
      const opacity = .42 + depth * settings.opacity * .028;
      const drift = Number.parseFloat(petal.style.getPropertyValue('--drift')) || 0;
      const curve = (index % 2 === 0 ? 1 : -1) * settings.curve * 4
        * (.7 + (index * 5) % 8 * .1);
      const endX = drift + 240;

      petal.style.setProperty('--petal-opacity', opacity.toFixed(3));
      for (const [property, progress] of pathPoints) {
        const bend = Math.sin(2 * Math.PI * progress)
          + .3 * Math.sin(4 * Math.PI * progress);
        petal.style.setProperty(property, `${(endX * progress + curve * bend).toFixed(2)}px`);
      }
      const swing = settings.speed * 11 * (.7 + (index * 3) % 8 * .1);
      petal.style.setProperty('--speed-swing', `${swing.toFixed(2)}px`);
    }
  };

  for (const [index, petal] of petals.entries()) {
    const duration = Number.parseFloat(petal.style.getPropertyValue('--duration')) * 1000;
    if (!Number.isFinite(duration) || duration <= 0) continue;
    const delay = Number.parseFloat(petal.style.getPropertyValue('--delay')) * 1000 || 0;
    const spinDuration = (9000 + (index * 1511) % 6500) * (reducedMotion ? 1.5 : 1);
    const swayDuration = (19000 + (index * 2531) % 14000) * (reducedMotion ? 1.5 : 1);
    const speedDuration = 21000 + (index * 2677) % 19000;
    petal.style.setProperty('--fall-delay', `${delay / 1.5 - now % (duration / 1.5)}ms`);
    petal.style.setProperty('--spin-duration', `${spinDuration}ms`);
    petal.style.setProperty('--spin-delay', `${-((now + index * 1637) % spinDuration)}ms`);
    petal.style.setProperty('--sway-duration', `${swayDuration}ms`);
    petal.style.setProperty('--sway-delay', `${-((now + index * 3187) % swayDuration)}ms`);
    petal.style.setProperty('--speed-duration', `${speedDuration}ms`);
    petal.style.setProperty('--speed-delay', `${-((now + index * 2741) % speedDuration)}ms`);
  }
  applySettings();
  layer.classList.add('is-ready');
})();
