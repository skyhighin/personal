window.createMusicQueue = function createMusicQueue(trackCount, initialMode, random = Math.random) {
  const indices = Array.from({ length: trackCount }, (_, index) => index);
  let currentIndex = null;
  let mode = initialMode;
  let history = [];
  let position = -1;
  let remaining = [];

  const randomIndex = length => Math.floor(random() * length);
  const otherIndices = () => indices.filter(index => index !== currentIndex);

  function resetShuffle() {
    history = currentIndex === null ? [] : [currentIndex];
    position = history.length - 1;
    remaining = otherIndices();
  }

  function select(index) {
    currentIndex = index;
    if (mode === 'shuffle' && position < 0) resetShuffle();
    return index;
  }

  function start() {
    return select(currentIndex ?? (mode === 'shuffle' ? randomIndex(trackCount) : 0));
  }

  function step(direction) {
    if (currentIndex === null) return start();
    if (mode !== 'shuffle') return select((currentIndex + direction + trackCount) % trackCount);
    if (trackCount === 1) return currentIndex;

    const nextPosition = position + direction;
    if (nextPosition >= 0 && nextPosition < history.length) {
      position = nextPosition;
      return select(history[position]);
    }

    remaining = remaining.filter(index => index !== currentIndex);
    if (!remaining.length) remaining = otherIndices();
    const [index] = remaining.splice(randomIndex(remaining.length), 1);
    if (direction < 0) {
      history.unshift(index);
    } else {
      history.push(index);
      position += 1;
    }
    return select(index);
  }

  return {
    get mode() { return mode; },
    setMode(nextMode) {
      mode = nextMode;
      if (mode === 'shuffle') resetShuffle();
    },
    start,
    step,
    // 页面上的歌名/歌手点击后直接跳播某一首：告诉队列当前是哪首，
    // 这样之后的上一首/下一首仍然接得上。
    select,
    afterEnd() {
      return mode === 'repeat-one' ? start() : step(1);
    },
  };
};
