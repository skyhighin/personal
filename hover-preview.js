(() => {
  const url = new URL(location.href);
  const localHosts = ['localhost', '127.0.0.1', '[::1]'];
  if (url.protocol !== 'http:' || !localHosts.includes(url.hostname)) return;

  const storageKey = 'personal-home.hover-preview-scale';
  const scaleProperty = '--text-hover-scale';
  let savedPercent;
  try {
    savedPercent = sessionStorage.getItem(storageKey);
  } catch {}
  if (url.searchParams.get('hover-preview') !== '1' && savedPercent == null) return;

  const panel = document.createElement('details');
  panel.className = 'hover-preview';
  panel.open = true;
  panel.innerHTML = `
    <summary>文字悬停放大 <output for="hover-preview-scale" aria-hidden="true"></output></summary>
    <div class="hover-preview-controls">
      <label class="visually-hidden" for="hover-preview-scale">文字悬停放大幅度</label>
      <input id="hover-preview-scale" type="range" min="0" max="5" step="0.5" value="2.5">
      <button type="button">退出试调</button>
    </div>`;

  const slider = panel.querySelector('input');
  const output = panel.querySelector('output');
  const root = document.documentElement;
  if (savedPercent != null && Number.isFinite(Number(savedPercent))) slider.value = savedPercent;

  function applyScale() {
    const percent = slider.value;
    root.style.setProperty(scaleProperty, String(1 + Number(percent) / 100));
    output.value = `${percent}%`;
    slider.setAttribute('aria-valuetext', `放大 ${percent}%`);
    try {
      sessionStorage.setItem(storageKey, percent);
    } catch {}
  }

  slider.addEventListener('input', applyScale);
  panel.querySelector('button').addEventListener('click', () => {
    try {
      sessionStorage.removeItem(storageKey);
    } catch {}
    root.style.removeProperty(scaleProperty);
    const currentUrl = new URL(location.href);
    if (currentUrl.searchParams.has('hover-preview')) {
      currentUrl.searchParams.delete('hover-preview');
      history.replaceState(history.state, '', currentUrl);
    }
    panel.remove();
  });
  applyScale();
  document.body.append(panel);
})();
