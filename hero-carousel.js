(() => {
  const slides = [
    'assets/backgrounds/home-01.webp',
    'assets/backgrounds/home-02.webp',
    'assets/backgrounds/home-03.webp',
    'assets/backgrounds/home-04.webp',
    'assets/backgrounds/home-05.webp',
    'assets/backgrounds/home-06.webp',
    'assets/backgrounds/home-07.webp',
    'assets/backgrounds/home-08.webp',
  ];
  const interval = 8000;

  function preload(src) {
    return new Promise(resolve => {
      const image = new Image();
      image.onload = async () => {
        try { await image.decode(); } catch { /* A loaded image can still be used. */ }
        resolve(true);
      };
      image.onerror = () => resolve(false);
      image.src = src;
    });
  }

  window.mountHeroCarousel = function mountHeroCarousel(hero, layerSelector, signal, fadeOutgoing = false) {
    if (!hero || signal.aborted) return;
    const layers = hero.querySelectorAll(layerSelector);
    if (layers.length !== 2) return;

    let currentSlide = Math.floor(Math.random() * slides.length);
    let frontLayer = -1;
    let rotationTimer;
    let transitionTimer;
    let switching = true;
    let autoPlay = true;
    let pendingSlide = null;

    function schedule() {
      clearTimeout(rotationTimer);
      if (signal.aborted || document.hidden || switching) return;
      if (pendingSlide !== null) {
        const index = pendingSlide;
        pendingSlide = null;
        showSlide(index);
      } else if (autoPlay) {
        rotationTimer = window.setTimeout(() => showSlide((currentSlide + 1) % slides.length), interval);
      }
    }

    function transitionTo(index) {
      const nextLayer = frontLayer < 0 ? 0 : 1 - frontLayer;
      const incoming = layers[nextLayer];
      const outgoing = layers[frontLayer];
      incoming.style.backgroundImage = `url("${slides[index]}")`;
      incoming.classList.remove('is-active', 'is-leaving');
      incoming.classList.add('is-entering');
      if (fadeOutgoing) outgoing?.classList.add('is-leaving');

      const duration = parseFloat(getComputedStyle(hero).getPropertyValue('--slide-duration')) || 1200;
      transitionTimer = window.setTimeout(() => {
        incoming.classList.add('is-active');
        incoming.classList.remove('is-entering');
        outgoing?.classList.remove('is-active', 'is-leaving');
        frontLayer = nextLayer;
        currentSlide = index;
        switching = false;
        schedule();
      }, duration + 50);
    }

    async function showInitial() {
      const start = currentSlide;
      for (let attempt = 0; attempt < slides.length; attempt += 1) {
        const index = (start + attempt) % slides.length;
        const loaded = await preload(slides[index]);
        if (signal.aborted) return;
        if (!loaded) continue;
        currentSlide = index;
        transitionTo(index);
        return;
      }
      switching = false;
      schedule();
    }

    async function showSlide(index) {
      if (signal.aborted) return;
      if (switching || document.hidden) {
        pendingSlide = index;
        return;
      }
      switching = true;
      clearTimeout(rotationTimer);
      const loaded = await preload(slides[index]);
      if (signal.aborted) return;
      if (loaded && !document.hidden) {
        transitionTo(index);
        return;
      }
      switching = false;
      schedule();
    }

    signal.addEventListener('abort', () => {
      clearTimeout(rotationTimer);
      clearTimeout(transitionTimer);
    }, { once: true });
    document.addEventListener('visibilitychange', schedule, { signal });
    showInitial();

    return {
      select(index) {
        autoPlay = false;
        showSlide(index);
      },
      resumeRandom() {
        autoPlay = true;
        const index = Math.floor(Math.random() * (slides.length - 1));
        showSlide(index >= currentSlide ? index + 1 : index);
      },
    };
  };
})();
