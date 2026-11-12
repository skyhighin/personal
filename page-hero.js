(window.sitePageModules ??= {}).pageHero = function mountPageHero(signal) {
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
  const hero = document.querySelector('.page-hero');
  if (!hero || signal.aborted) return;
  const layers = hero.querySelectorAll('.page-hero-background');
  if (layers.length !== 2) return;

  const interval = 8000;
  const transitionDuration = parseFloat(getComputedStyle(hero).getPropertyValue('--slide-duration')) || 1200;
  let currentSlide = Math.floor(Math.random() * slides.length);
  let frontLayer = 0;
  let rotationTimer;
  let transitionTimer;
  let switching = true;

  const schedule = () => {
    clearTimeout(rotationTimer);
    if (!signal.aborted && !document.hidden && !switching) {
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

  async function showNext() {
    if (signal.aborted || switching || document.hidden) return;
    switching = true;
    clearTimeout(rotationTimer);
    const nextSlide = (currentSlide + 1) % slides.length;
    const loaded = await preload(slides[nextSlide]);
    if (signal.aborted) return;
    if (!loaded || document.hidden) {
      switching = false;
      schedule();
      return;
    }

    const incomingIndex = 1 - frontLayer;
    const incoming = layers[incomingIndex];
    const outgoing = layers[frontLayer];
    incoming.style.backgroundImage = `url("${slides[nextSlide]}")`;
    incoming.classList.remove('is-active');
    incoming.classList.add('is-entering');

    transitionTimer = window.setTimeout(() => {
      incoming.classList.add('is-active');
      incoming.classList.remove('is-entering');
      outgoing.classList.remove('is-active');
      frontLayer = incomingIndex;
      currentSlide = nextSlide;
      switching = false;
      schedule();
    }, transitionDuration + 50);
  }

  signal.addEventListener('abort', () => {
    clearTimeout(rotationTimer);
    clearTimeout(transitionTimer);
  }, { once: true });
  document.addEventListener('visibilitychange', schedule, { signal });
  showInitial();
};
