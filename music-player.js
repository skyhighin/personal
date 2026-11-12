(() => {
  const playlist = [
    {
      title: 'hotline bling',
      artist: 'Billie Eilish',
      src: 'assets/music/hotline%20bling/hotline%20bling%20-%20Billie%20Eilish.mp3',
      cover: 'assets/music/hotline%20bling/cover.jpg'
    },
    {
      title: '春雨里洗过的太阳',
      artist: '王力宏',
      src: encodeURI('assets/music/春雨里洗过的太阳/春雨里洗过的太阳 - 王力宏.mp3'),
      cover: encodeURI('assets/music/春雨里洗过的太阳/cover.jpg')
    },
    {
      title: 'Holy',
      artist: 'Justin Bieber, Chance the Rapper',
      src: encodeURI('assets/music/Holy/Holy - Justin Bieber,Chance the Rapper.mp3'),
      cover: 'assets/music/Holy/cover.jpg'
    },
    {
      title: 'SPEED DEMON',
      artist: 'Justin Bieber',
      src: encodeURI('assets/music/SPEED DEMON/SPEED DEMON - Justin Bieber.mp3'),
      cover: encodeURI('assets/music/SPEED DEMON/cover.jpg')
    },
    {
      title: 'STAY',
      artist: 'The Kid LAROI, Justin Bieber',
      src: encodeURI('assets/music/STAY/STAY - The Kid LAROI,Justin Bieber.mp3'),
      cover: 'assets/music/STAY/cover.jpg'
    },
    {
      title: 'Peaches',
      artist: 'Justin Bieber, Daniel Caesar, GIVĒON',
      src: encodeURI('assets/music/Peaches/Peaches - Justin Bieber,Daniel Caesar,GIVĒON.mp3'),
      cover: encodeURI('assets/music/Peaches/cover.jpg')
    },
    {
      title: '那沙漠里的水',
      artist: '方大同',
      src: encodeURI('assets/music/那沙漠里的水/那沙漠里的水 - 方大同.mp3'),
      cover: encodeURI('assets/music/那沙漠里的水/cover.jpg')
    },
    {
      title: 'Love Song',
      artist: '方大同',
      src: encodeURI('assets/music/Love Song/Love Song - 方大同.mp3'),
      cover: encodeURI('assets/music/Love Song/cover.jpg')
    },
    {
      title: '小小虫',
      artist: '方大同',
      src: encodeURI('assets/music/小小虫/小小虫 - 方大同.mp3'),
      cover: encodeURI('assets/music/小小虫/cover.jpg')
    },
    {
      title: 'Melody',
      artist: '陶喆',
      src: encodeURI('assets/music/Melody/Melody - 陶喆.mp3'),
      cover: encodeURI('assets/music/Melody/cover.jpg')
    },
    {
      title: '爱爱爱',
      artist: '方大同',
      src: encodeURI('assets/music/爱爱爱/爱爱爱 - 方大同.mp3'),
      cover: encodeURI('assets/music/爱爱爱/cover.jpg')
    },
    {
      title: '三人游',
      artist: '方大同',
      src: encodeURI('assets/music/三人游/三人游 - 方大同.mp3'),
      cover: encodeURI('assets/music/三人游/cover.jpg')
    },
    {
      title: '唯一',
      artist: '王力宏',
      src: encodeURI('assets/music/唯一/唯一 - 王力宏.mp3'),
      cover: encodeURI('assets/music/唯一/cover.jpg')
    },
    {
      title: '飞机场的1030',
      artist: '陶喆',
      src: encodeURI('assets/music/飞机场的1030/飞机场的1030 - 陶喆.mp3'),
      cover: encodeURI('assets/music/飞机场的1030/cover.jpg')
    },
    {
      title: '特别的人',
      artist: '方大同',
      src: encodeURI('assets/music/特别的人/特别的人 - 方大同.mp3'),
      cover: encodeURI('assets/music/特别的人/cover.jpg')
    },
    {
      title: 'Ghost',
      artist: 'Justin Bieber',
      src: encodeURI('assets/music/Ghost/Ghost - Justin Bieber.mp3'),
      cover: encodeURI('assets/music/Ghost/cover.jpg')
    },
    {
      title: '流沙',
      artist: '陶喆',
      src: encodeURI('assets/music/流沙/流沙 - 陶喆.mp3'),
      cover: encodeURI('assets/music/流沙/cover.jpg')
    },
    {
      title: '普通朋友',
      artist: '陶喆',
      src: encodeURI('assets/music/普通朋友/普通朋友 - 陶喆.mp3'),
      cover: encodeURI('assets/music/普通朋友/cover.jpg')
    },
    {
      title: '梅雨季',
      artist: '张震岳',
      src: encodeURI('assets/music/梅雨季/梅雨季 - 张震岳.mp3'),
      cover: encodeURI('assets/music/梅雨季/cover.jpg')
    },
    {
      title: 'So Sick',
      artist: 'Ne-Yo',
      src: encodeURI('assets/music/So Sick/So Sick - Ne-Yo.mp3'),
      cover: encodeURI('assets/music/So Sick/cover.jpg')
    },
    {
      title: '蘇州河 (慕容雪 - Mandarin Version)',
      artist: '薛凯琪',
      src: encodeURI('assets/music/蘇州河 (慕容雪 - Mandarin Version)/蘇州河 (慕容雪 - Mandarin Version) - 薛凯琪.mp3'),
      cover: encodeURI('assets/music/蘇州河 (慕容雪 - Mandarin Version)/cover.jpg')
    },
    {
      title: '小宇',
      artist: '张震岳',
      src: encodeURI('assets/music/小宇/小宇 - 张震岳.mp3'),
      cover: encodeURI('assets/music/小宇/cover.jpg')
    },
    {
      title: '九月底',
      artist: '余佳运',
      src: encodeURI('assets/music/九月底/九月底 - 余佳运.mp3'),
      cover: encodeURI('assets/music/九月底/cover.jpg')
    },
    {
      title: 'Lonely',
      artist: 'Justin Bieber, Benny Blanco',
      src: encodeURI('assets/music/Lonely/Lonely - Justin Bieber,Benny Blanco.mp3'),
      cover: encodeURI('assets/music/Lonely/cover.jpg')
    }
  ];

  const defaultVolume = 30;
  const volumeKey = 'personal-home-music-volume-percent';
  const modeKey = 'personal-home-music-playback-mode';
  const fadeDuration = 300;
  const MODES = ['repeat-all', 'shuffle', 'repeat-one'];
  const MODE_LABELS = {
    'repeat-all': '列表循环',
    'shuffle': '随机播放',
    'repeat-one': '单曲循环'
  };

  const formatTime = seconds => {
    if (!Number.isFinite(seconds)) return '0:00';
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  };

  document.addEventListener('DOMContentLoaded', () => {
    const actions = document.querySelector('.site-header .header-actions');
    if (!actions) return;

    let currentIndex = null;
    let playMode = 'shuffle';
    let shuffleHistory = [];
    let shufflePosition = -1;
    let shuffleRemaining = [];
    let isScrubbing = false;

    try {
      const savedMode = sessionStorage.getItem(modeKey);
      if (savedMode && MODES.includes(savedMode)) playMode = savedMode;
    } catch { /* Storage may be unavailable. */ }

    const player = document.createElement('div');
    player.className = 'music-player';
    player.dataset.state = 'paused';
    player.dataset.mode = playMode;
    player.innerHTML = `
      <button class="music-toggle" type="button" aria-label="播放音乐" aria-pressed="false" title="播放音乐">
        <img class="music-cover" alt="" hidden>
        <svg class="music-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 17.5V5.5L20 3v12.5M9 17.5c0 1.4-1.5 2.5-3.3 2.5S2.5 18.9 2.5 17.5 4 15 5.7 15 9 16.1 9 17.5Zm11-2c0 1.4-1.5 2.5-3.3 2.5s-3.2-1.1-3.2-2.5 1.4-2.5 3.2-2.5 3.3 1.1 3.3 2.5ZM9 9l11-2.5"/>
          <line class="music-mute-line" x1="5" y1="5" x2="19" y2="19"/>
        </svg>
      </button>
      <div class="music-popover">
        <div class="music-popover-card" role="group" aria-label="音乐播放器">
          <div class="music-track-title">
            <span class="music-song-name"></span>
            <span class="music-track-artist"></span>
          </div>
          <div class="music-status" role="status" aria-live="polite">点击音乐图标播放</div>
          <div class="music-controls-row">
            <div class="music-transport">
              <button class="music-skip" type="button" data-music-action="previous" aria-label="上一首" title="上一首"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5v14m14-14L8 12l11 7V5Z"/></svg></button>
              <button class="music-play" type="button" aria-label="播放音乐" title="播放音乐"><svg class="music-play-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7V5Z"/></svg><svg class="music-pause-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14m8-14v14"/></svg></button>
              <button class="music-skip" type="button" data-music-action="next" aria-label="下一首" title="下一首"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 5v14M5 5l11 7-11 7V5Z"/></svg></button>
            </div>
            <button class="music-mode" type="button" aria-label="播放模式：${MODE_LABELS[playMode]}" title="${MODE_LABELS[playMode]}">
              <svg class="mode-svg mode-svg-repeat-all" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>
              <svg class="mode-svg mode-svg-shuffle" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>
              <svg class="mode-svg mode-svg-repeat-one" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/><text x="12" y="15" text-anchor="middle" font-size="8" font-weight="700" fill="currentColor">1</text></svg>
            </button>
          </div>
          <div class="music-time"><span class="music-current">0:00</span><span class="music-duration">0:00</span></div>
          <input class="music-progress" type="range" min="0" max="1000" value="0" aria-label="播放进度" disabled>
          <label class="music-volume-label" for="music-volume">音量 <output>${defaultVolume}%</output></label>
          <input class="music-volume" id="music-volume" type="range" min="0" max="100" value="${defaultVolume}" aria-label="音量">
        </div>
      </div>
      <audio preload="none"></audio>
    `;
    actions.insertBefore(player, actions.querySelector('.theme-toggle'));

    const audio = player.querySelector('audio');
    const toggle = player.querySelector('.music-toggle');
    const playButton = player.querySelector('.music-play');
    const progress = player.querySelector('.music-progress');
    const current = player.querySelector('.music-current');
    const duration = player.querySelector('.music-duration');
    const volume = player.querySelector('.music-volume');
    const volumeOutput = player.querySelector('.music-volume-label output');
    const status = player.querySelector('.music-status');
    const songName = player.querySelector('.music-song-name');
    const trackArtist = player.querySelector('.music-track-artist');
    const coverImg = player.querySelector('.music-cover');
    const modeButton = player.querySelector('.music-mode');

    try {
      const storedVolume = sessionStorage.getItem(volumeKey);
      if (storedVolume !== null) {
        const saved = Number(storedVolume);
        if (Number.isFinite(saved) && saved >= 0 && saved <= 100) volume.value = String(saved);
      }
    } catch { /* Storage may be unavailable. */ }
    let graph = null;
    let graphAttempted = false;
    let fade = { from: 0, to: 0, start: 0, end: 0 };
    let fadeFrame;
    let pauseTimer;
    let wantsPlayback = false;
    let playRequest = 0;

    const fadeClock = () => graph ? graph.context.currentTime * 1000 : performance.now();
    const gainAt = time => {
      if (time >= fade.end) return fade.to;
      const progress = Math.max(0, (time - fade.start) / (fade.end - fade.start));
      return fade.from + (fade.to - fade.from) * progress;
    };

    const applyVolume = () => {
      const level = Number(volume.value) / 100;
      if (graph) graph.level.gain.value = level;
      else audio.volume = level * gainAt(fadeClock());
    };

    const connectAudioGraph = () => {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (graphAttempted || !AudioContext || window.location.protocol === 'file:') return;
      graphAttempted = true;
      let context;
      try {
        context = new AudioContext();
        const envelope = context.createGain();
        const level = context.createGain();
        envelope.gain.value = 0;
        envelope.connect(level);
        level.connect(context.destination);
        context.createMediaElementSource(audio).connect(envelope);
        graph = { context, envelope, level };
        audio.volume = 1;
        applyVolume();
      } catch {
        context?.close().catch(() => {});
      }
    };

    const fadeTo = (target, duration = 0) => {
      const now = fadeClock();
      const from = duration ? gainAt(now) : target;
      fade = { from, to: target, start: now, end: now + duration };
      if (graph) {
        // Separate the fade envelope from the level controlled by the slider.
        const gain = graph.envelope.gain;
        gain.cancelScheduledValues(now / 1000);
        gain.setValueAtTime(from, now / 1000);
        if (duration) gain.linearRampToValueAtTime(target, fade.end / 1000);
        return;
      }
      window.cancelAnimationFrame(fadeFrame);
      const update = () => {
        applyVolume();
        if (fadeClock() < fade.end) fadeFrame = window.requestAnimationFrame(update);
      };
      update();
    };

    applyVolume();
    volumeOutput.value = `${volume.value}%`;

    const updateModeIcon = () => {
      player.querySelectorAll('.mode-svg').forEach(svg => {
        svg.classList.toggle('is-active', svg.classList.contains('mode-svg-' + playMode));
      });
      modeButton.title = MODE_LABELS[playMode];
      modeButton.setAttribute('aria-label', '播放模式：' + MODE_LABELS[playMode]);
    };
    updateModeIcon();

    const setState = (state, message) => {
      player.dataset.state = state;
      const active = state === 'playing' || state === 'loading';
      const label = active ? '暂停音乐' : '播放音乐';
      toggle.setAttribute('aria-label', label);
      toggle.setAttribute('aria-pressed', String(active));
      toggle.title = label;
      playButton.setAttribute('aria-label', label);
      playButton.title = label;
      status.textContent = message;
    };

    const updateProgress = () => {
      const length = audio.duration;
      const ready = Number.isFinite(length) && length > 0;
      progress.disabled = !ready;
      duration.textContent = ready ? formatTime(length) : '0:00';
      if (isScrubbing) return;
      progress.value = ready ? String(Math.round(audio.currentTime / length * 1000)) : '0';
      current.textContent = formatTime(audio.currentTime);
    };

    const resetProgress = () => {
      isScrubbing = false;
      progress.disabled = true;
      progress.value = '0';
      current.textContent = duration.textContent = '0:00';
    };

    const loadTrack = index => {
      const track = playlist[index];
      resetProgress();
      audio.src = track.src;
      songName.textContent = songName.title = track.title;
      trackArtist.textContent = trackArtist.title = track.artist;
      if (track.cover) {
        coverImg.src = track.cover;
        coverImg.hidden = false;
        player.dataset.hasCover = 'true';
      } else {
        coverImg.hidden = true;
        player.dataset.hasCover = 'false';
      }
    };

    const randomIndex = length => Math.floor(Math.random() * length);
    const firstIndex = () => playMode === 'shuffle' ? randomIndex(playlist.length) : 0;
    const otherIndices = () => playlist.map((_, index) => index).filter(index => index !== currentIndex);

    const resetShuffle = () => {
      shuffleHistory = currentIndex === null ? [] : [currentIndex];
      shufflePosition = shuffleHistory.length - 1;
      shuffleRemaining = otherIndices();
    };

    const getTrackIndex = step => {
      if (currentIndex === null) return firstIndex();
      if (playMode !== 'shuffle') return (currentIndex + step + playlist.length) % playlist.length;
      if (playlist.length === 1) return currentIndex;

      const position = shufflePosition + step;
      if (position >= 0 && position < shuffleHistory.length) {
        shufflePosition = position;
        return shuffleHistory[shufflePosition];
      }

      shuffleRemaining = shuffleRemaining.filter(index => index !== currentIndex);
      if (!shuffleRemaining.length) shuffleRemaining = otherIndices();
      const [index] = shuffleRemaining.splice(randomIndex(shuffleRemaining.length), 1);
      if (step < 0) {
        shuffleHistory.unshift(index);
      } else {
        shuffleHistory.push(index);
        shufflePosition += 1;
      }
      return index;
    };

    const resetPlayback = () => {
      clearTimeout(pauseTimer);
      pauseTimer = undefined;
      fadeTo(0);
      wantsPlayback = false;
      playRequest += 1;
    };

    const failPlayback = message => {
      resetPlayback();
      audio.pause();
      setState('error', message);
    };

    const startPlayback = (fadeIn = false) => {
      clearTimeout(pauseTimer);
      pauseTimer = undefined;
      wantsPlayback = true;
      const request = ++playRequest;
      connectAudioGraph();
      fadeTo(fadeIn ? gainAt(fadeClock()) : 1);
      setState('loading', '正在加载音乐…');
      // Both calls run within the click when playback needs user activation.
      const context = graph?.context;
      const resumeContext = context && context.state !== 'running' ? context.resume() : undefined;
      Promise.all([resumeContext, audio.play()]).then(() => {
        if (request !== playRequest || !wantsPlayback || audio.paused) return;
        if (fadeIn) fadeTo(1, fadeDuration);
        setState('playing', '正在播放');
      }).catch(() => {
        if (request === playRequest && wantsPlayback) failPlayback('播放失败，请再试一次');
      });
    };

    const pausePlayback = () => {
      wantsPlayback = false;
      playRequest += 1;
      const finishPause = () => {
        pauseTimer = undefined;
        fadeTo(0);
        audio.pause();
        setState('paused', '已暂停');
      };
      if (audio.paused || gainAt(fadeClock()) === 0 || Number(volume.value) === 0) {
        finishPause();
        return;
      }
      setState('paused', '正在暂停…');
      fadeTo(0, fadeDuration);
      pauseTimer = window.setTimeout(finishPause, fadeDuration);
    };

    const playTrack = (index, fadeIn = false) => {
      currentIndex = index;
      if (playMode === 'shuffle' && shufflePosition < 0) resetShuffle();
      loadTrack(index);
      startPlayback(fadeIn);
    };

    const togglePlayback = () => {
      if (wantsPlayback) {
        pausePlayback();
      } else if (audio.getAttribute('src') && !audio.error) {
        startPlayback(true);
      } else {
        playTrack(currentIndex ?? firstIndex(), true);
      }
    };

    toggle.addEventListener('click', togglePlayback);
    playButton.addEventListener('click', togglePlayback);

    player.querySelectorAll('.music-skip').forEach(button => {
      button.addEventListener('click', () => {
        const step = button.dataset.musicAction === 'next' ? 1 : -1;
        playTrack(getTrackIndex(step));
      });
    });

    modeButton.addEventListener('click', () => {
      const currentIdx = MODES.indexOf(playMode);
      playMode = MODES[(currentIdx + 1) % MODES.length];
      if (playMode === 'shuffle') resetShuffle();
      player.dataset.mode = playMode;
      updateModeIcon();
      try { sessionStorage.setItem(modeKey, playMode); } catch { /* Storage may be unavailable. */ }
    });

    const previewTime = () => Number(progress.value) / Number(progress.max) * audio.duration;
    const seekNotice = '这个位置暂时无法跳转，请稍后再试';

    const canSeekTo = target => {
      if (!Number.isFinite(target)) return false;
      const ranges = audio.seekable;
      for (let i = 0; i < ranges.length; i++) {
        if (target >= ranges.start(i) && target <= ranges.end(i)) return true;
      }
      return false;
    };

    progress.addEventListener('input', () => {
      if (progress.disabled) return;
      isScrubbing = true;
      current.textContent = formatTime(previewTime());
    });
    progress.addEventListener('change', () => {
      if (!isScrubbing) return;
      const target = previewTime();
      isScrubbing = false;
      if (canSeekTo(target)) {
        audio.currentTime = target;
        if (status.textContent === seekNotice) status.textContent = audio.paused ? '已暂停' : '正在播放';
      } else {
        status.textContent = seekNotice;
      }
      updateProgress();
    });
    for (const event of ['pointercancel', 'blur']) {
      progress.addEventListener(event, () => {
        if (!isScrubbing) return;
        isScrubbing = false;
        updateProgress();
      });
    }

    volume.addEventListener('input', () => {
      applyVolume();
      volumeOutput.value = `${volume.value}%`;
      try { sessionStorage.setItem(volumeKey, volume.value); } catch { /* Storage may be unavailable. */ }
    });

    audio.addEventListener('playing', () => {
      if (wantsPlayback) setState('playing', '正在播放');
    });
    audio.addEventListener('waiting', () => {
      if (wantsPlayback && !audio.paused) setState('loading', '正在缓冲…');
    });
    audio.addEventListener('pause', () => {
      if (!audio.paused || audio.ended || player.dataset.state === 'error') return;
      resetPlayback();
      setState('paused', '已暂停');
    });
    audio.addEventListener('ended', () => {
      if (!audio.ended) return;
      if (wantsPlayback) {
        playTrack(playMode === 'repeat-one' ? currentIndex : getTrackIndex(1));
      } else {
        resetPlayback();
        setState('paused', '已暂停');
      }
    });
    audio.addEventListener('error', () => {
      if (audio.error) failPlayback('音频加载失败');
    });
    audio.addEventListener('emptied', resetProgress);
    for (const event of ['loadedmetadata', 'durationchange', 'timeupdate', 'seeked']) {
      audio.addEventListener(event, updateProgress);
    }

    toggle.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse') player.classList.add('is-open');
    });
    document.addEventListener('pointerdown', event => {
      if (player.contains(event.target)) return;
      player.classList.remove('is-open');
      if (player.contains(document.activeElement)) document.activeElement.blur();
    });
    player.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      player.classList.remove('is-open');
      actions.querySelector('.theme-toggle')?.focus();
    });
  });
})();
