/* =====================================================
   蓋章互動：點印章把它拿起來，再點頁面任何地方蓋章。

   這個檔案不用改：
   - 蓋出來的字，會自動用 index.html 裡印章上的字
   - 蓋出來的顏色，會跟著 style.css 裡的 --theme
   - 把印章換成照片的話，這個互動會自動關掉
   ===================================================== */
(function () {
  var seal = document.querySelector('.seal');
  var sheet = document.querySelector('.sheet');
  if (!seal || !sheet) return;

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hint = document.querySelector('.seal-hint');
  var hintText = hint ? hint.textContent : '';
  var stamping = false;
  var ink = 1;            // 印泥量：每蓋一次淡一點，重新拿起印章就補滿
  var stampCount = 0;
  var MAX_STAMPS = 60;

  function sealText() {
    return seal.textContent.trim() || '印';
  }

  function themeColor() {
    var c = getComputedStyle(document.documentElement).getPropertyValue('--theme').trim();
    return c || '#B8432F';
  }

  function svgEl(name, attrs) {
    var el = document.createElementNS(SVG_NS, name);
    for (var k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  }

  /* ---------- 1. 印泥質感：三種濾鏡，讓每個章長得不太一樣 ---------- */
  var defs = svgEl('svg', { width: '0', height: '0', 'aria-hidden': 'true' });
  defs.style.position = 'absolute';
  [3, 11, 27].forEach(function (seed, i) {
    var f = svgEl('filter', { id: 'ink-' + i, x: '-15%', y: '-15%', width: '130%', height: '130%' });
    // 細的顆粒：讓邊緣有一點毛邊
    f.appendChild(svgEl('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.85', numOctaves: '2', seed: seed, result: 'grain' }));
    f.appendChild(svgEl('feDisplacementMap', { in: 'SourceGraphic', in2: 'grain', scale: '4', xChannelSelector: 'R', yChannelSelector: 'G', result: 'rough' }));
    // 大塊的斑駁：像印泥沒有沾均勻
    f.appendChild(svgEl('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.045', numOctaves: '3', seed: seed + 7, result: 'blot' }));
    f.appendChild(svgEl('feColorMatrix', { in: 'blot', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.4 0 0 0 2.05', result: 'mask' }));
    f.appendChild(svgEl('feComposite', { in: 'rough', in2: 'mask', operator: 'in' }));
    defs.appendChild(f);
  });
  document.body.appendChild(defs);

  /* ---------- 2. 畫一個印章（SVG） ---------- */
  function makeSeal(filterId) {
    var text = sealText();
    var size = text.length === 1 ? 56 : text.length === 2 ? 36 : 26;
    var svg = svgEl('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
    var g = svgEl('g', filterId ? { filter: 'url(#' + filterId + ')' } : {});
    g.appendChild(svgEl('rect', { x: 4, y: 4, width: 92, height: 92, rx: 10, fill: themeColor() }));
    g.appendChild(svgEl('rect', { x: 12.5, y: 12.5, width: 75, height: 75, rx: 6, fill: 'none', stroke: '#fff', 'stroke-width': 3 }));
    var t = svgEl('text', {
      x: 50, y: 52, 'text-anchor': 'middle', 'dominant-baseline': 'central',
      'font-size': size, 'font-weight': 900, fill: '#fff',
      'font-family': '"Noto Serif TC", "Noto Serif CJK TC", "Songti TC", "PMingLiU", serif'
    });
    t.textContent = text;
    g.appendChild(t);
    svg.appendChild(g);
    return svg;
  }

  /* ---------- 3. 頁面上要用到的元素 ---------- */
  var layer = document.createElement('div');
  layer.className = 'stamp-layer';
  sheet.appendChild(layer);

  var ghost = document.createElement('div');
  ghost.className = 'stamp-ghost';
  var ghostInner = document.createElement('div');
  ghostInner.className = 'ghost-inner';
  ghost.appendChild(ghostInner);
  document.body.appendChild(ghost);

  var bar = document.createElement('div');
  bar.className = 'stamp-bar';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', '蓋章工具');
  bar.innerHTML =
    '<span>點頁面任何地方蓋章</span>' +
    '<button type="button" class="clear" disabled>清除</button>' +
    '<button type="button" class="done">完成</button>';
  document.body.appendChild(bar);
  var clearBtn = bar.querySelector('.clear');
  var doneBtn = bar.querySelector('.done');

  /* ---------- 4. 拿起／放下印章 ---------- */
  function setStamping(on) {
    stamping = on;
    document.body.classList.toggle('stamping', on);
    seal.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (hint) hint.textContent = on ? '再點一次收起來' : hintText;
    if (on) {
      ink = 1;
      ghostInner.innerHTML = '';
      ghostInner.appendChild(makeSeal(null));
    } else {
      ghost.classList.remove('show');
    }
  }

  function restart(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  /* ---------- 5. 蓋章 ---------- */
  function stampAt(clientX, clientY) {
    var box = sheet.getBoundingClientRect();
    var mark = document.createElement('div');
    mark.className = 'imprint';
    mark.style.left = (clientX - box.left) + 'px';
    mark.style.top = (clientY - box.top) + 'px';
    mark.style.setProperty('--r', (Math.random() * 24 - 14).toFixed(1) + 'deg');
    mark.style.setProperty('--o', (0.86 * ink + Math.random() * 0.1).toFixed(2));
    mark.appendChild(makeSeal('ink-' + (stampCount % 3)));
    layer.appendChild(mark);

    stampCount++;
    ink = Math.max(0.4, ink - 0.09);
    if (layer.children.length > MAX_STAMPS) layer.removeChild(layer.firstChild);
    clearBtn.disabled = false;

    if (!reduceMotion) {
      restart(ghostInner, 'press');
      restart(sheet, 'jolt');
    }
  }

  /* ---------- 6. 事件 ---------- */
  seal.addEventListener('click', function (e) {
    setStamping(!stamping);
    if (stamping) moveGhost(e);
  });

  // 用「捕捉」階段攔下點擊：蓋章模式時，點連結也只會蓋章、不會跳頁
  document.addEventListener('click', function (e) {
    if (!stamping) return;
    if (seal.contains(e.target) || bar.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    stampAt(e.clientX, e.clientY);
  }, true);

  function moveGhost(e) {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (!e.clientX && !e.clientY) return;
    ghost.style.transform = 'translate(' + (e.clientX - 42) + 'px,' + (e.clientY - 42) + 'px)';
    var overBar = bar.contains(e.target);
    ghost.classList.toggle('show', stamping && !overBar);
  }
  document.addEventListener('pointermove', function (e) {
    if (stamping) moveGhost(e);
  });
  document.addEventListener('pointerleave', function () {
    ghost.classList.remove('show');
  });
  document.documentElement.addEventListener('mouseleave', function () {
    ghost.classList.remove('show');
  });

  document.addEventListener('keydown', function (e) {
    if (stamping && e.key === 'Escape') {
      setStamping(false);
      seal.focus();
    }
  });

  clearBtn.addEventListener('click', function () {
    layer.innerHTML = '';
    stampCount = 0;
    clearBtn.disabled = true;
  });
  doneBtn.addEventListener('click', function () {
    setStamping(false);
    seal.focus();
  });
})();
