// Keep the authored GPA data in the SVG; only connect each point to its labels and guides.
(window.sitePageModules ??= {}).learningChart = function mountLearningChart() {
  const svg = document.querySelector('.gpa-chart svg');
  const baseline = svg?.querySelector('line');
  if (!svg || !baseline) return;

  const startX = Number(baseline.getAttribute('x1'));
  const endX = Number(baseline.getAttribute('x2'));
  const zeroY = Number(baseline.getAttribute('y1'));
  const namespace = 'http://www.w3.org/2000/svg';

  function guide(x1, y1, x2, y2, direction) {
    const line = document.createElementNS(namespace, 'line');
    line.setAttribute('class', `gpa-guide gpa-guide-${direction}`);
    line.setAttribute('x1', x1);
    line.setAttribute('y1', y1);
    line.setAttribute('x2', x2);
    line.setAttribute('y2', y2);
    line.setAttribute('aria-hidden', 'true');
    return line;
  }

  for (const dot of [...svg.querySelectorAll('circle')]) {
    const value = dot.nextElementSibling;
    const term = value?.nextElementSibling;
    const x = Number(dot.getAttribute('cx'));
    const y = Number(dot.getAttribute('cy'));
    if (value?.localName !== 'text' || term?.localName !== 'text' ||
        ![startX, endX, zeroY, x, y].every(Number.isFinite)) continue;

    const point = document.createElementNS(namespace, 'g');
    point.setAttribute('class', 'gpa-point');
    point.setAttribute('tabindex', '0');
    point.setAttribute('role', 'group');
    point.setAttribute('aria-label', `${term.textContent}：GPA ${value.textContent}`);

    const hitArea = document.createElementNS(namespace, 'circle');
    hitArea.setAttribute('class', 'gpa-hit');
    hitArea.setAttribute('cx', x);
    hitArea.setAttribute('cy', y);
    hitArea.setAttribute('r', '14');
    hitArea.setAttribute('aria-hidden', 'true');

    dot.classList.add('gpa-point-dot');
    value.classList.add('gpa-value');
    term.classList.add('gpa-term');
    dot.before(point);
    point.append(
      guide(startX, y, endX, y, 'horizontal'),
      guide(x, y, x, zeroY, 'vertical'),
      hitArea, dot, value, term
    );
  }
};
