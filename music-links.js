// 「关于我」页面的歌单：点歌名直接播放，点只有歌手名的条目就从这位歌手的歌里
// 随机抽一首。曲库里没有的会明确说一句，而不是点了没反应。
//
// 页面上的标记约定：
//   data-song="曲库里的准确歌名"    → 点它播放这一首
//   data-artist="歌手名"            → 点它随机播放这位歌手的一首
// 没有这两个属性的元素原样不动，所以「口味演变」里那些历史提及不受影响。
(window.sitePageModules ??= {}).musicLinks = function mountMusicLinks(signal) {
  const list = document.querySelector('.about-page .music-list');
  if (!list) return;

  const targets = Array.from(list.querySelectorAll('[data-song], [data-artist]'));
  if (!targets.length) return;

  let toast;
  let toastTimer;

  const say = message => {
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'music-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.append(toast);
    }
    toast.textContent = message;
    // 强制一次重排，连续点击同一条时也能重新播放淡入
    void toast.offsetWidth;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2400);
  };

  signal.addEventListener('abort', () => {
    clearTimeout(toastTimer);
    toast?.remove();
    toast = undefined;
  });

  const makeClickable = (element, label, run) => {
    element.classList.add('is-playable');
    element.setAttribute('role', 'button');
    element.setAttribute('tabindex', '0');
    element.setAttribute('aria-label', label);
    element.title = label;
    element.addEventListener('click', run, { signal });
    element.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      run();
    }, { signal });
  };

  const makeUnavailable = (element, message) => {
    element.classList.add('is-missing');
    element.title = message;
    element.addEventListener('click', () => say(message), { signal });
  };

  const apply = music => {
    if (!music) return;
    for (const element of targets) {
      const title = element.dataset.song;
      const artist = element.dataset.artist;

      if (title) {
        const index = music.indexOfTitle(title);
        if (index < 0) {
          makeUnavailable(element, `曲库里还没有《${title}》`);
          continue;
        }
        const real = music.playlist[index].title;
        makeClickable(element, `播放 ${real}`, () => {
          if (!music.playTitle(title)) say(`曲库里还没有《${title}》`);
        });
        continue;
      }

      if (artist) {
        // 提示文案用元素自己的可见文字，所以「R&B」这种分组也能说人话。
        const shown = element.textContent.trim() || artist;
        if (music.randomIndexOfArtist(artist) < 0) {
          makeUnavailable(element, `曲库里还没有${shown}的歌`);
          continue;
        }
        makeClickable(element, `随机播放${shown}`, () => {
          if (!music.playArtist(artist)) say(`曲库里还没有${shown}的歌`);
        });
      }
    }
  };

  if (window.personalHomeMusic) {
    apply(window.personalHomeMusic);
  } else {
    // 播放器脚本先加载，但模块挂载顺序不保证，等它就绪再绑一次。
    window.addEventListener('personal-home-music-ready',
      () => apply(window.personalHomeMusic), { once: true, signal });
  }
};
