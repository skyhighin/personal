const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const context = vm.createContext({ window: {} });
const run = file => vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
run('music-playlist.js');
run('music-queue.js');
run('photo-data.js');
const { musicPlaylist, createMusicQueue, travelAlbums } = context.window;

test('随机首曲、随机轮次和上一首／下一首的历史', () => {
  const queue = createMusicQueue(4, 'shuffle', () => 0.6);
  assert.equal(queue.start(), 2);
  const second = queue.step(1);
  assert.equal(queue.step(-1), 2);
  assert.equal(queue.step(1), second);
  const round = [2, second, queue.afterEnd(), queue.afterEnd()];
  assert.equal(new Set(round).size, 4);
  assert.notEqual(queue.afterEnd(), round.at(-1));
});

test('单曲循环只影响自然播完，列表循环首尾相接', () => {
  const queue = createMusicQueue(3, 'repeat-one');
  assert.equal(queue.start(), 0);
  assert.equal(queue.afterEnd(), 0);
  assert.equal(queue.step(-1), 2);
  assert.equal(queue.afterEnd(), 2);
  assert.equal(queue.step(1), 0);
  queue.setMode('repeat-all');
  assert.equal(queue.afterEnd(), 1);
  queue.setMode('shuffle');
  const next = queue.step(1);
  assert.notEqual(next, 1);
  assert.equal(queue.step(-1), 1);
});

test('曲目、封面和相册引用的文件存在', () => {
  const trackPaths = musicPlaylist.flatMap(track => [track.src, track.cover].filter(Boolean));
  const photoPaths = Object.values(travelAlbums).flatMap(city =>
    (city.sections ?? [city]).flatMap(section => section.photos.map(photo => photo.src))
  );
  for (const url of [...trackPaths, ...photoPaths]) {
    assert.ok(fs.statSync(path.join(root, decodeURI(url))).isFile(), url);
  }
});

test('松开滑块时才跳转，不可定位或取消拖动时保留原进度', async () => {
  const elements = new Map();
  function element(selector) {
    if (!elements.has(selector)) {
      elements.set(selector, Object.assign(new EventTarget(), {
        dataset: {},
        querySelector: element,
        querySelectorAll: () => [],
        setAttribute() {},
      }));
    }
    return elements.get(selector);
  }
  const audio = element('audio');
  let time = 12;
  const seeks = [];
  Object.defineProperty(audio, 'currentTime', {
    get: () => time,
    set(value) {
      seeks.push(value);
      time = value;
    },
  });
  Object.assign(audio, {
    duration: 200,
    paused: true,
    getAttribute: () => null,
    play() {
      this.paused = false;
      return Promise.resolve();
    },
    seekable: { length: 1, start: () => 0, end: () => 100 },
  });
  const actions = element('.site-header .header-actions');
  actions.insertBefore = () => {};
  const document = Object.assign(new EventTarget(), { querySelector: element, createElement: element });
  const playerContext = vm.createContext({
    document,
    window: {
      musicPlaylist, createMusicQueue: (count, mode) => createMusicQueue(count, mode, () => 0.5),
      location: { protocol: 'http:' },
      requestAnimationFrame() {}, cancelAnimationFrame() {},
    },
    sessionStorage: { getItem: () => null },
    performance,
    clearTimeout,
  });
  const progress = element('.music-progress');
  progress.max = '1000';
  element('.music-volume').value = '30';
  const dispatch = (target, type) => target.dispatchEvent(new Event(type));

  vm.runInContext(fs.readFileSync(path.join(root, 'music-player.js'), 'utf8'), playerContext);
  dispatch(document, 'DOMContentLoaded');
  dispatch(element('.music-toggle'), 'click');
  await new Promise(resolve => setImmediate(resolve));
  const first = musicPlaylist[Math.floor(musicPlaylist.length / 2)];
  assert.equal(element('div').dataset.mode, 'shuffle');
  assert.equal(audio.src, first.src);
  assert.equal(element('.music-song-name').textContent, first.title);
  assert.equal(element('.music-track-artist').textContent, first.artist);
  dispatch(audio, 'loadedmetadata');

  progress.value = '400';
  dispatch(progress, 'input');
  dispatch(audio, 'timeupdate');
  assert.equal(element('.music-current').textContent, '1:20');
  assert.deepEqual(seeks, []);
  dispatch(progress, 'change');
  dispatch(progress, 'change');
  assert.deepEqual(seeks, [80]);

  progress.value = '800';
  dispatch(progress, 'input');
  dispatch(progress, 'change');
  assert.equal(progress.value, '400');
  assert.deepEqual(seeks, [80]);

  progress.value = '200';
  dispatch(progress, 'input');
  dispatch(progress, 'pointercancel');
  dispatch(progress, 'change');
  assert.equal(progress.value, '400');
  assert.deepEqual(seeks, [80]);
});
