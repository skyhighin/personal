(window.sitePageModules ??= {}).pageHero = function mountPageHero(signal) {
  window.mountHeroCarousel(document.querySelector('.page-hero'), '.page-hero-background', signal);
};
