(() => {
  const storageKey = 'personal-home-theme';
  const systemPreference = window.matchMedia('(prefers-color-scheme: dark)');
  const stackedHeader = window.matchMedia('(max-width: 560px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const applyHeaderLayout = () => {
    document.documentElement.dataset.headerLayout = stackedHeader.matches ? 'stacked' : 'single';
  };

  const getStoredTheme = () => {
    try {
      const theme = sessionStorage.getItem(storageKey);
      return theme === 'light' || theme === 'dark' ? theme : null;
    } catch {
      return null;
    }
  };

  const getSystemTheme = () => (systemPreference.matches ? 'dark' : 'light');

  const applyTheme = theme => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    const button = document.querySelector('.theme-toggle');
    if (!button) return;
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    button.querySelector('.theme-icon').textContent = nextTheme === 'dark' ? '☾' : '☀';
    button.setAttribute('aria-label', `切换为${nextTheme === 'dark' ? '深色' : '浅色'}模式`);
    button.title = button.getAttribute('aria-label');
  };

  applyTheme(getStoredTheme() || getSystemTheme());
  applyHeaderLayout();

  document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('.site-header');
    const nav = header?.querySelector('nav');
    if (!header || !nav) return;

    const actions = document.createElement('div');
    actions.className = 'header-actions';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'theme-toggle';
    button.innerHTML = '<span class="theme-icon" aria-hidden="true"></span>';
    actions.append(nav, button);
    header.append(actions);
    applyTheme(document.documentElement.dataset.theme);
    applyHeaderLayout();

    let navMotion;
    stackedHeader.addEventListener('change', () => {
      if (reducedMotion.matches || !nav.animate) {
        navMotion?.cancel();
        applyHeaderLayout();
        return;
      }
      const previousTop = nav.getBoundingClientRect().top;
      navMotion?.cancel();
      applyHeaderLayout();
      const offset = Math.max(-16, Math.min(16, previousTop - nav.getBoundingClientRect().top));
      navMotion = nav.animate([
        { opacity: .72, translate: `0 ${offset}px` },
        { opacity: 1, translate: '0 0' },
      ], { duration: 180, easing: 'ease-out' });
    });

    button.addEventListener('click', () => {
      const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { sessionStorage.setItem(storageKey, nextTheme); } catch {}
      applyTheme(nextTheme);
    });

    systemPreference.addEventListener('change', () => {
      if (!getStoredTheme()) applyTheme(getSystemTheme());
    });
  });
})();
