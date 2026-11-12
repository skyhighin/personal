// Keep the source text intact while giving each readable phrase a hover target.
(window.sitePageModules ??= {}).interaction = function mountInteraction(signal) {
  const contentRoots = document.querySelectorAll(
    '.home-content-shell, .about-page, .page-hero-content, footer'
  );
  const textContainers = 'h1, h2, h3, h4, h5, h6, p, li, td, th, caption, dt, dd, span, strong, em, figcaption';
  const excluded = 'a, button, [role="button"], svg, script, style, .hover-phrase, .hover-group, .about-intro .bio, .home-section-heading, .recent-items, .recent-update, [aria-hidden="true"]';
  const sentenceBoundary = /[，。！？；;!?·]/u;

  function phrases(value) {
    if (value.trim().length <= 34) return [value];

    const result = [];
    let phrase = '';
    for (let index = 0; index < value.length; index += 1) {
      const character = value[index];
      phrase += character;
      if (sentenceBoundary.test(character) || (/[.,]/u.test(character) && /\s/u.test(value[index + 1] || ''))) {
        result.push(phrase);
        phrase = '';
      }
    }
    if (phrase) result.push(phrase);
    return result;
  }

  function enhance(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const candidates = [];
    while (walker.nextNode()) candidates.push(walker.currentNode);

    for (const node of candidates) {
      const parent = node.parentElement;
      if (!parent || !node.nodeValue.trim() || !parent.closest(textContainers) || parent.closest(excluded)) continue;

      const replacement = document.createDocumentFragment();
      for (const part of phrases(node.nodeValue)) {
        const leading = part.match(/^\s*/u)[0];
        const trailing = part.match(/\s*$/u)[0];
        const core = part.slice(leading.length, part.length - trailing.length);
        if (leading) replacement.append(document.createTextNode(leading));
        if (core && /[\p{L}\p{N}]/u.test(core)) {
          const span = document.createElement('span');
          span.className = 'hover-phrase';
          span.textContent = core;
          replacement.append(span);
        } else if (core) {
          replacement.append(document.createTextNode(core));
        }
        if (trailing && part.trim()) replacement.append(document.createTextNode(trailing));
      }
      node.replaceWith(replacement);
    }
  }

  for (const root of contentRoots) enhance(root);

  // Travel builds album headings, notes, and captions after a city is selected.
  for (const dialog of document.querySelectorAll('#city-album, #photo-viewer')) {
    const observer = new MutationObserver(() => enhance(dialog));
    observer.observe(dialog, { childList: true, subtree: true });
    signal.addEventListener('abort', () => observer.disconnect(), { once: true });
  }
};
