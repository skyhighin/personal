(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const { body } = document;
    const header = body.querySelector(':scope > .site-header');
    if (!header) return;

    const directory = new URL('./', document.baseURI);
    const routes = new Map([
      ['', 'home'], ['index.html', 'home'], ['about.html', 'about'],
      ['learning.html', 'learning'], ['travel.html', 'travel'],
    ].map(([path, page]) => [new URL(path, directory).pathname, page]));
    const routeFor = url => url.origin === directory.origin ? routes.get(url.pathname) : undefined;
    const contentOf = container => [...container.querySelectorAll(':scope > [data-page-content]')];
    const detailsIn = nodes => nodes.flatMap(node => [...node.querySelectorAll('details')]);
    const scriptsOf = (page, url) => [...page.head.querySelectorAll('script[data-page-script][src]')]
      .map(script => ({
        url: new URL(script.getAttribute('src'), url).href,
        mount: script.dataset.pageScript,
      }));

    function mountPage(scripts) {
      const controller = new AbortController();
      for (const script of scripts) {
        if (script.mount) window.sitePageModules?.[script.mount]?.(controller.signal);
      }
      return controller;
    }

    // Keep the same flower layer, navigation, theme switch, and audio element between views.
    const petals = body.querySelector('.hero-drift');
    if (petals) body.append(petals);
    let content = contentOf(body);
    const initialScripts = scriptsOf(document, document.baseURI);
    let pageLifetime = mountPage(initialScripts);
    if (!content.length || !['http:', 'https:'].includes(location.protocol)) return;

    const navLinks = [...header.querySelectorAll('nav a')];
    const loadedScripts = new Map(initialScripts.map(script => [script.url, Promise.resolve()]));
    const entryStates = new Map();
    const historyKey = 'personalHomeEntry';
    const historyPrefix = Date.now().toString(36);
    let entryNumber = 0;
    const newEntry = () => `${historyPrefix}-${entryNumber++}`;
    let currentEntry = history.state?.[historyKey] ?? newEntry();
    history.replaceState({ ...history.state, [historyKey]: currentEntry }, '');
    history.scrollRestoration = 'manual';
    let pendingNavigation;

    function loadScript(url) {
      if (loadedScripts.has(url)) return loadedScripts.get(url);
      const source = new URL(url);
      if (source.origin !== directory.origin || !source.pathname.startsWith(directory.pathname)) {
        throw new Error(`Unexpected page script: ${url}`);
      }
      const element = document.createElement('script');
      element.src = url;
      const ready = new Promise((resolve, reject) => {
        element.addEventListener('load', resolve, { once: true });
        element.addEventListener('error', () => reject(new Error(`Unable to load ${url}`)), { once: true });
        document.head.append(element);
      }).catch(error => {
        element.remove();
        loadedScripts.delete(url);
        throw error;
      });
      loadedScripts.set(url, ready);
      return ready;
    }

    async function navigate(url, entry, restore = false) {
      pendingNavigation?.abort();
      const request = new AbortController();
      pendingNavigation = request;
      // 切页期间的等待标志。样式的进度线有 200ms 延迟，快的时候根本不会出现。
      document.documentElement.dataset.navigating = '';

      try {
        const page = routeFor(url);
        const response = await fetch(url, { signal: request.signal });
        if (!response.ok || routeFor(new URL(response.url)) !== page) {
          throw new Error(`Unable to load ${url.pathname}`);
        }
        const next = new DOMParser().parseFromString(await response.text(), 'text/html');
        const nextContent = contentOf(next.body);
        if (next.body.dataset.page !== page || !nextContent.some(node => node.matches('main'))) {
          throw new Error(`Incomplete page: ${url.pathname}`);
        }
        const scripts = scriptsOf(next, url);
        for (const script of scripts) {
          if (request.signal.aborted) return;
          await loadScript(script.url);
          if (script.mount && typeof window.sitePageModules?.[script.mount] !== 'function') {
            throw new Error(`Missing page initializer: ${script.mount}`);
          }
        }
        if (request.signal.aborted) return;

        const replacements = nextContent.map(node => document.importNode(node, true));
        for (const node of replacements) node.querySelector('.hero-drift')?.remove();
        entryStates.set(currentEntry, {
          position: { left: window.scrollX, top: window.scrollY },
          details: detailsIn(content).map(details => details.open),
        });
        const nextEntry = entry ?? newEntry();
        const restored = restore ? entryStates.get(nextEntry) : undefined;
        if (!restore) history.pushState({ [historyKey]: nextEntry }, '', url);
        else if (!entry) history.replaceState({ ...history.state, [historyKey]: nextEntry }, '');
        currentEntry = nextEntry;

        pageLifetime.abort();
        for (const node of content) node.remove();
        header.after(...replacements);
        content = replacements;
        if (restored) {
          detailsIn(content).forEach((details, index) => {
            if (typeof restored.details[index] === 'boolean') details.open = restored.details[index];
          });
        }
        body.dataset.page = page;
        document.title = next.title;
        for (const link of navLinks) {
          if (routeFor(new URL(link.href)) === page) link.setAttribute('aria-current', 'page');
          else link.removeAttribute('aria-current');
        }
        pageLifetime = mountPage(scripts);

        const heading = content.find(node => node.querySelector('h1'))?.querySelector('h1');
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
        }
        if (restored) window.scrollTo({ ...restored.position, behavior: 'instant' });
        else {
          const fragment = decodeURIComponent(url.hash.slice(1));
          const anchor = fragment && document.getElementById(fragment);
          if (anchor) anchor.scrollIntoView({ behavior: 'instant' });
          else window.scrollTo({ left: 0, top: 0, behavior: 'instant' });
        }
      } catch (error) {
        if (request.signal.aborted) return;
        console.error(error);
        // Direct HTML entry points also handle unavailable content or scripts.
        if (restore || location.href === url.href) location.reload();
        else location.assign(url);
      } finally {
        if (pendingNavigation === request) {
          pendingNavigation = undefined;
          delete document.documentElement.dataset.navigating;
        }
      }
    }

    document.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.altKey ||
          event.ctrlKey || event.metaKey || event.shiftKey) return;
      const link = event.target.closest?.('a[href]');
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute('download') ||
          (link.target && link.target !== '_self')) return;
      const url = new URL(link.href);
      if (!routeFor(url)) return;

      event.preventDefault();
      if (url.href === location.href && !pendingNavigation) {
        if (!url.hash) window.scrollTo({ left: 0, top: 0, behavior: 'instant' });
        return;
      }
      navigate(url);
    });

    window.addEventListener('popstate', event => {
      const url = new URL(location.href);
      if (routeFor(url)) navigate(url, event.state?.[historyKey], true);
    });
  });
})();
