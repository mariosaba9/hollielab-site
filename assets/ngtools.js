/* Hollie Lab - strumenti gratuiti per nonogram (tutto nel browser, nessun server).
   Una sola libreria per tre pagine: risolutore, immagine->nonogram, nonogram stampabile. */
(function () {
  'use strict';
  var T = window.NT_T || {};
  function $(id) { return document.getElementById(id); }
  function fmt(s, o) { return String(s).replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  function div(c) { var d = document.createElement('div'); if (c) d.className = c; return d; }

  /* ---------- indizi ---------- */
  function lineClues(a) {
    var r = [], c = 0;
    for (var i = 0; i < a.length; i++) { if (a[i] === 1) c++; else if (c) { r.push(c); c = 0; } }
    if (c) r.push(c);
    return r.length ? r : [0];
  }
  function gridClues(g, w, h) {
    var rc = [], cc = [], x, y, col;
    for (y = 0; y < h; y++) rc.push(lineClues(g.slice(y * w, (y + 1) * w)));
    for (x = 0; x < w; x++) { col = []; for (y = 0; y < h; y++) col.push(g[y * w + x]); cc.push(lineClues(col)); }
    return { rc: rc, cc: cc };
  }
  function norm(c) { return c.filter(function (n) { return n > 0; }); }

  /* ---------- risolutore: logica sulla singola linea + ricerca ---------- */
  function lineSolve(cl, s) {
    var n = s.length, m = cl.length, W = m + 1, i, j, k, c, ok, nx;
    var F = new Uint8Array((n + 1) * W), R = new Uint8Array((n + 1) * W);
    function fits(i, c) {
      if (i + c > n) return false;
      for (var q = i; q < i + c; q++) if (s[q] === 2) return false;
      return i + c === n || s[i + c] !== 1;
    }
    for (i = n; i >= 0; i--) for (j = m; j >= 0; j--) {
      if (i === n) { F[i * W + j] = j === m ? 1 : 0; continue; }
      ok = false;
      if (s[i] !== 1 && F[(i + 1) * W + j]) ok = true;
      if (!ok && j < m) { c = cl[j]; if (fits(i, c)) { nx = Math.min(i + c + 1, n); if (F[nx * W + j + 1]) ok = true; } }
      F[i * W + j] = ok ? 1 : 0;
    }
    R[0] = 1;
    var canF = new Uint8Array(n), canE = new Uint8Array(n);
    for (i = 0; i < n; i++) for (j = 0; j <= m; j++) {
      if (!R[i * W + j]) continue;
      if (s[i] !== 1 && F[(i + 1) * W + j]) { R[(i + 1) * W + j] = 1; canE[i] = 1; }
      if (j < m) {
        c = cl[j];
        if (fits(i, c)) {
          nx = Math.min(i + c + 1, n);
          if (F[nx * W + j + 1]) {
            R[nx * W + j + 1] = 1;
            for (k = i; k < i + c; k++) canF[k] = 1;
            if (i + c < n) canE[i + c] = 1;
          }
        }
      }
    }
    var out = new Array(n);
    for (k = 0; k < n; k++) {
      if (canF[k] && !canE[k]) out[k] = 1;
      else if (canE[k] && !canF[k]) out[k] = 2;
      else if (!canF[k] && !canE[k]) return null;
      else out[k] = 0;
    }
    return out;
  }
  function propagate(g, w, h, rc, cc) {
    var changed = true, x, y, i, line, res;
    while (changed) {
      changed = false;
      for (y = 0; y < h; y++) {
        line = g.slice(y * w, (y + 1) * w);
        res = lineSolve(rc[y], line); if (!res) return false;
        for (i = 0; i < w; i++) if (res[i] !== line[i]) { g[y * w + i] = res[i]; changed = true; }
      }
      for (x = 0; x < w; x++) {
        line = []; for (y = 0; y < h; y++) line.push(g[y * w + x]);
        res = lineSolve(cc[x], line); if (!res) return false;
        for (y = 0; y < h; y++) if (res[y] !== line[y]) { g[y * w + x] = res[y]; changed = true; }
      }
    }
    return true;
  }
  /* limit: quante soluzioni cercare (2 basta per sapere se e' unica); cap: nodi massimi */
  function solveAll(rc, cc, limit, cap) {
    var h = rc.length, w = cc.length, sols = [], nodes = 0, aborted = false;
    rc = rc.map(norm); cc = cc.map(norm);
    var g0 = []; for (var i = 0; i < w * h; i++) g0.push(0);
    function rec(g) {
      if (aborted) return;
      if (++nodes > cap) { aborted = true; return; }
      if (!propagate(g, w, h, rc, cc)) return;
      var k = g.indexOf(0);
      if (k < 0) { sols.push(g); return; }
      for (var v = 1; v <= 2; v++) {
        var g2 = g.slice(); g2[k] = v; rec(g2);
        if (sols.length >= limit || aborted) return;
      }
    }
    rec(g0);
    return { sols: sols, aborted: aborted };
  }
  function verdict(r) {
    if (r.sols.length >= 2) return 'multiple';
    if (r.sols.length === 1) return r.aborted ? 'found' : 'unique';
    return r.aborted ? 'unknown' : 'none';
  }

  /* ---------- disegno della griglia con gli indizi ---------- */
  function fitCell(w, maxLeft, avail, max) {
    var c = Math.floor(avail / (w + maxLeft * 0.75 + 0.6));
    return Math.max(9, Math.min(max || 30, c));
  }
  function board(el, rc, cc, g, o) {
    o = o || {};
    var w = cc.length, h = rc.length, i, top = div('nt-top'), left = div('nt-left'), cells = div('nt-cells');
    el.innerHTML = '';
    el.className = 'nt-board' + (o.cls ? ' ' + o.cls : '');
    el.style.setProperty('--w', w); el.style.setProperty('--h', h);
    el.style.setProperty('--cell', o.cell + (o.unit || 'px'));
    if (!o.noClues) {
      cc.forEach(function (c) { var d = div('nt-tc'); d.innerHTML = c.map(function (n) { return '<b>' + n + '</b>'; }).join(''); top.appendChild(d); });
      rc.forEach(function (c) { var d = div('nt-lc'); d.innerHTML = c.map(function (n) { return '<b>' + n + '</b>'; }).join(''); left.appendChild(d); });
      el.appendChild(top); el.appendChild(left);
    }
    for (i = 0; i < w * h; i++) {
      var x = i % w, y = (i / w) | 0, d = div('nt-c' + (g && g[i] === 1 ? ' f' : '') + (g && g[i] === 2 ? ' x' : '') +
        (x % 5 === 4 && x !== w - 1 ? ' r5' : '') + (y % 5 === 4 && y !== h - 1 ? ' d5' : ''));
      d.dataset.i = i; cells.appendChild(d);
    }
    el.appendChild(cells);
    return cells;
  }
  function maxLen(a) { return a.reduce(function (m, c) { return Math.max(m, c.length); }, 0); }
  function autoBoard(el, rc, cc, g, max) {
    var avail = Math.max(260, (el.parentNode ? el.parentNode.clientWidth : 320) - 12);
    return board(el, rc, cc, g, { cell: fitCell(cc.length, maxLen(rc), avail, max) });
  }
  function msg(el, kind, text) { el.className = 'nt-msg ' + kind; el.textContent = text; el.hidden = !text; }

  /* ---------- stampa (la pagina PDF si ottiene dalla finestra di stampa) ---------- */
  function printSheet(puzzles, withSolutions) {
    var old = $('nt-sheet'); if (old) old.remove();
    var sheet = div(''); sheet.id = 'nt-sheet';
    puzzles.forEach(function (p, n) {
      var pg = div('nt-pg'), h = document.createElement('h2'), b = div(), w = p.cc.length, hh = p.rc.length;
      h.textContent = fmt(T.puzzleN, { n: n + 1, w: w, h: hh });
      pg.appendChild(h); pg.appendChild(b);
      var mm = Math.min(10, 175 / (w + maxLen(p.rc) * 0.75 + 0.6), 225 / (hh + maxLen(p.cc) * 0.75 + 0.6));
      board(b, p.rc, p.cc, null, { cell: Math.floor(mm * 10) / 10, unit: 'mm', cls: 'nt-paper' });
      var f = document.createElement('p'); f.className = 'nt-foot'; f.textContent = T.printFoot; pg.appendChild(f);
      sheet.appendChild(pg);
    });
    if (withSolutions) {
      var pg2 = div('nt-pg'), h2 = document.createElement('h2'); h2.textContent = T.solutions; pg2.appendChild(h2);
      var wrap = div('nt-sols');
      puzzles.forEach(function (p, n) {
        var box = div('nt-sol'), cap = document.createElement('p'), b = div();
        cap.textContent = fmt(T.puzzleN, { n: n + 1, w: p.cc.length, h: p.rc.length });
        box.appendChild(cap); box.appendChild(b); wrap.appendChild(box);
        board(b, p.rc, p.cc, p.g, { cell: Math.floor(Math.min(5, 80 / p.cc.length) * 10) / 10, unit: 'mm', cls: 'nt-paper', noClues: true });
      });
      pg2.appendChild(wrap); sheet.appendChild(pg2);
    }
    document.body.appendChild(sheet);
    window.print();
  }

  /* ---------- PNG ---------- */
  function drawPng(rc, cc, g) {
    var w = cc.length, h = rc.length, C = 28, pad = 16, fs = 15;
    var cv = document.createElement('canvas'), ctx = cv.getContext('2d');
    ctx.font = 'bold ' + fs + 'px sans-serif';
    var lw = 0; rc.forEach(function (c) { lw = Math.max(lw, ctx.measureText(c.join(' ')).width); });
    lw = Math.ceil(lw) + 12; var th = maxLen(cc) * (fs + 2) + 10;
    cv.width = pad * 2 + lw + w * C; cv.height = pad * 2 + th + h * C + 22;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    var ox = pad + lw, oy = pad + th, x, y;
    if (g) { ctx.fillStyle = '#111'; for (y = 0; y < h; y++) for (x = 0; x < w; x++) if (g[y * w + x] === 1) ctx.fillRect(ox + x * C, oy + y * C, C, C); }
    ctx.strokeStyle = '#999'; ctx.lineWidth = 1;
    for (x = 0; x <= w; x++) { ctx.lineWidth = (x % 5 === 0 || x === w) ? 2 : 1; ctx.strokeStyle = (x % 5 === 0 || x === w) ? '#333' : '#aaa'; ctx.beginPath(); ctx.moveTo(ox + x * C, oy); ctx.lineTo(ox + x * C, oy + h * C); ctx.stroke(); }
    for (y = 0; y <= h; y++) { ctx.lineWidth = (y % 5 === 0 || y === h) ? 2 : 1; ctx.strokeStyle = (y % 5 === 0 || y === h) ? '#333' : '#aaa'; ctx.beginPath(); ctx.moveTo(ox, oy + y * C); ctx.lineTo(ox + w * C, oy + y * C); ctx.stroke(); }
    ctx.fillStyle = '#111'; ctx.font = 'bold ' + fs + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    cc.forEach(function (c, i) { c.forEach(function (n, k) { ctx.fillText(n, ox + i * C + C / 2, oy - 8 - (c.length - 1 - k) * (fs + 2)); }); });
    ctx.textAlign = 'right';
    rc.forEach(function (c, j) { ctx.fillText(c.join(' '), ox - 8, oy + j * C + C / 2); });
    ctx.textAlign = 'left'; ctx.font = '12px sans-serif'; ctx.fillStyle = '#666'; ctx.fillText('unico-game.com', pad, cv.height - 12);
    return cv;
  }
  function download(cv, name) {
    cv.toBlob(function (b) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    }, 'image/png');
  }

  /* ---------- strumento 1: risolutore ---------- */
  function initSolver() {
    var rows = $('s-rows'), cols = $('s-cols'), out = $('nt-out'), m = $('nt-msg');
    function parse(txt, who) {
      var lines = txt.replace(/\r/g, '').split('\n');
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      return lines.map(function (l) { var a = (l.match(/\d+/g) || []).map(Number); return a.length ? a : [0]; });
    }
    function check(cl, size, label) {
      for (var i = 0; i < cl.length; i++) {
        var c = norm(cl[i]), s = c.reduce(function (a, b) { return a + b; }, 0) + Math.max(0, c.length - 1);
        if (s > size) return fmt(T.tooBig, { what: label, n: i + 1, size: size });
      }
      return '';
    }
    function run() {
      out.innerHTML = '';
      var rc = parse(rows.value), cc = parse(cols.value);
      if (!rc.length || !cc.length) return msg(m, 'bad', T.needBoth);
      if (rc.length > 40 || cc.length > 40) return msg(m, 'bad', T.tooLarge);
      var e = check(rc, cc.length, T.rowWord) || check(cc, rc.length, T.colWord);
      if (e) return msg(m, 'bad', e);
      var sr = 0, sc = 0;
      rc.forEach(function (c) { norm(c).forEach(function (n) { sr += n; }); });
      cc.forEach(function (c) { norm(c).forEach(function (n) { sc += n; }); });
      if (sr !== sc) return msg(m, 'bad', fmt(T.sumDiff, { a: sr, b: sc }));
      var r = solveAll(rc, cc, 2, 4000), v = verdict(r);
      if (v === 'none' || v === 'unknown') return msg(m, 'bad', v === 'none' ? T.none : T.unknown);
      msg(m, v === 'unique' ? 'ok' : 'warn', fmt(T[v], { w: cc.length, h: rc.length }));
      var b = div(); out.appendChild(b);
      autoBoard(b, rc, cc, r.sols[0], 30);
      var bar = div('nt-bar');
      var png = document.createElement('button'); png.type = 'button'; png.className = 'ng-b'; png.textContent = T.dlSol;
      png.onclick = function () { download(drawPng(rc, cc, r.sols[0]), 'nonogram-solution.png'); };
      var pr = document.createElement('button'); pr.type = 'button'; pr.className = 'ng-b'; pr.textContent = T.print;
      pr.onclick = function () { printSheet([{ rc: rc, cc: cc, g: r.sols[0] }], true); };
      bar.appendChild(png); bar.appendChild(pr); out.appendChild(bar);
    }
    $('nt-go').onclick = run;
    $('nt-clear').onclick = function () { rows.value = ''; cols.value = ''; out.innerHTML = ''; msg(m, '', ''); };
    $('nt-ex').onclick = function () {
      var g = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], a = [];
      g.forEach(function (l) { for (var i = 0; i < l.length; i++) a.push(l[i] === '#' ? 1 : 0); });
      var k = gridClues(a, 7, 6);
      rows.value = k.rc.map(function (c) { return c.join(' '); }).join('\n');
      cols.value = k.cc.map(function (c) { return c.join(' '); }).join('\n');
      run();
    };
  }

  /* ---------- strumento 2: immagine -> nonogram ---------- */
  function initImage() {
    var file = $('im-file'), colsI = $('im-cols'), thr = $('im-thr'), inv = $('im-inv'), out = $('nt-out'), m = $('nt-msg'),
      info = $('im-info'), bar = $('im-bar'), thrV = $('im-thrv'), colsV = $('im-colsv'), ctrl = $('im-ctrl');
    var img = null, grid = null, w = 0, h = 0, timer = 0, paint = 1, painting = false, cellsEl = null;
    function halve(src, tw, th) {
      var cur = src, cw = src.naturalWidth || src.width, ch = src.naturalHeight || src.height;
      while (cw / 2 > tw && ch / 2 > th) {
        var c = document.createElement('canvas'); c.width = Math.round(cw / 2); c.height = Math.round(ch / 2);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(cur, 0, 0, c.width, c.height);
        cur = c; cw = c.width; ch = c.height;
      }
      return cur;
    }
    function lum() {
      w = +colsI.value; h = Math.max(1, Math.min(40, Math.round(w * img.naturalHeight / img.naturalWidth)));
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
      x.drawImage(halve(img, w, h), 0, 0, w, h);
      var d = x.getImageData(0, 0, w, h).data, L = [];
      for (var i = 0; i < w * h; i++) L.push(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
      return L;
    }
    function otsu(L) {
      var hist = new Array(256).fill(0), i; L.forEach(function (v) { hist[Math.round(v)]++; });
      var tot = L.length, sum = 0; for (i = 0; i < 256; i++) sum += i * hist[i];
      var sb = 0, wb = 0, best = 0, bt = 128;
      for (i = 0; i < 256; i++) { wb += hist[i]; if (!wb) continue; var wf = tot - wb; if (!wf) break; sb += i * hist[i];
        var mb = sb / wb, mf = (sum - sb) / wf, v = wb * wf * (mb - mf) * (mb - mf); if (v > best) { best = v; bt = i; } }
      return Math.max(20, Math.min(235, bt));
    }
    var lastL = null;
    function build(auto) {
      if (!img) return;
      lastL = lum();
      if (auto) { thr.value = otsu(lastL); }
      thrV.textContent = thr.value; colsV.textContent = colsI.value;
      grid = lastL.map(function (v) { var f = v < +thr.value ? 1 : 0; return inv.checked ? 1 - f : f; });
      show();
    }
    function show() {
      var k = gridClues(grid, w, h);
      cellsEl = autoBoard(out, k.rc, k.cc, grid, 26);
      cellsEl.classList.add('edit');
      var n = grid.reduce(function (a, b) { return a + b; }, 0);
      info.textContent = fmt(T.imgInfo, { w: w, h: h, n: n });
      bar.hidden = false; msg(m, 'warn', T.checking);
      clearTimeout(timer); timer = setTimeout(check, 200);
    }
    function check() {
      var k = gridClues(grid, w, h);
      if (!grid.some(function (v) { return v === 1; })) return msg(m, 'bad', T.empty);
      var r = solveAll(k.rc, k.cc, 2, 500), v = verdict(r);
      msg(m, v === 'unique' ? 'ok' : 'warn', T['im_' + v]);
    }
    function cellAt(e) { var el = document.elementFromPoint(e.clientX, e.clientY); return el && el.classList.contains('nt-c') ? el : null; }
    function set(el) {
      var i = +el.dataset.i; if (grid[i] === paint) return;
      grid[i] = paint; el.classList.toggle('f', paint === 1);
    }
    out.addEventListener('pointerdown', function (e) {
      var el = cellAt(e); if (!el || !grid) return;
      paint = grid[+el.dataset.i] === 1 ? 0 : 1; painting = true; set(el); e.preventDefault();
    });
    out.addEventListener('pointermove', function (e) { if (!painting) return; var el = cellAt(e); if (el) set(el); });
    function stop() { if (!painting) return; painting = false; show(); }
    window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop);
    file.onchange = function () {
      var f = file.files && file.files[0]; if (!f) return;
      if (!/^image\//.test(f.type)) return msg(m, 'bad', T.notImage);
      var im = new Image();
      im.onload = function () { img = im; ctrl.hidden = false; build(true); };
      im.onerror = function () { msg(m, 'bad', T.notImage); };
      im.src = URL.createObjectURL(f);
    };
    colsI.oninput = function () { build(true); };
    thr.oninput = function () { build(false); };
    inv.onchange = function () { build(false); };
    $('im-auto').onclick = function () { build(true); };
    $('im-png').onclick = function () { var k = gridClues(grid, w, h); download(drawPng(k.rc, k.cc, null), 'nonogram-puzzle.png'); };
    $('im-pngs').onclick = function () { var k = gridClues(grid, w, h); download(drawPng(k.rc, k.cc, grid), 'nonogram-solution.png'); };
    $('im-print').onclick = function () { var k = gridClues(grid, w, h); printSheet([{ rc: k.rc, cc: k.cc, g: grid }], true); };
  }

  /* ---------- strumento 3: nonogram da stampare ---------- */
  function initPrint() {
    var sizeI = $('pr-size'), countI = $('pr-count'), uniq = $('pr-uniq'), out = $('nt-out'), m = $('nt-msg'),
      bar = $('pr-bar'), solChk = $('pr-sol'), dens = $('pr-dens');
    var list = [];
    function randomGrid(n, d) {
      var g = [], i, x, y, k;
      for (i = 0; i < n * n; i++) g.push(Math.random() < d ? 1 : 0);
      for (k = 0; k < 2; k++) { var g2 = g.slice();   // due passate di smussatura: macchie piu' leggibili
        for (y = 0; y < n; y++) for (x = 0; x < n; x++) { var s = 0, c = 0;
          for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var yy = y + dy, xx = x + dx;
            if (yy >= 0 && yy < n && xx >= 0 && xx < n) { s += g[yy * n + xx]; c++; } }
          g2[y * n + x] = s / c > 0.5 ? 1 : (s / c < 0.4 ? 0 : g[y * n + x]); }
        g = g2; }
      return g;
    }
    function make(n, d, needUnique) {
      var tries = n <= 10 ? 80 : (n <= 15 ? 40 : 14), best = null, i;
      for (i = 0; i < tries; i++) {
        var g = randomGrid(n, d), k = gridClues(g, n, n);
        if (g.indexOf(1) < 0) continue;
        if (!needUnique) return { g: g, rc: k.rc, cc: k.cc, ok: true };
        var v = verdict(solveAll(k.rc, k.cc, 2, 800));
        best = { g: g, rc: k.rc, cc: k.cc, ok: v === 'unique' };
        if (best.ok) return best;
      }
      return best;
    }
    function show() {
      var p = list[0]; if (!p) return;
      var b = div(); out.innerHTML = ''; out.appendChild(b);
      var avail = Math.max(260, out.clientWidth - 12);
      board(b, p.rc, p.cc, solChk.checked ? p.g : null, { cell: fitCell(p.cc.length, maxLen(p.rc), avail, 30) });
    }
    function gen() {
      var n = +sizeI.value, c = +countI.value, d = +dens.value / 100, u = uniq.checked, bad = 0;
      msg(m, 'warn', T.generating);
      setTimeout(function () {
        list = [];
        for (var i = 0; i < c; i++) { var p = make(n, d, u); if (!p) { i--; continue; } if (!p.ok) bad++; list.push(p); }
        bar.hidden = false; show();
        msg(m, bad ? 'warn' : 'ok', bad ? fmt(T.someMulti, { n: bad }) : fmt(T.ready, { n: c, size: n + '×' + n }));
      }, 30);
    }
    $('pr-go').onclick = gen;
    solChk.onchange = show;
    $('pr-print').onclick = function () { if (list.length) printSheet(list, $('pr-withsol').checked); };
    $('pr-png').onclick = function () { if (list.length) download(drawPng(list[0].rc, list[0].cc, null), 'nonogram-puzzle.png'); };
    gen();
  }

  var tool = document.body.getAttribute('data-nt') || (($('nt') || {}).dataset || {}).tool;
  if (tool === 'solver') initSolver(); else if (tool === 'image') initImage(); else if (tool === 'print') initPrint();
  window.NT = { gridClues: gridClues, solveAll: solveAll, verdict: verdict };
})();
