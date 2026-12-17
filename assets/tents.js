/* Risolutore di Tents and Trees (tende e alberi) - Hollie Lab, 16/12/2026.
   Tutto gira nel browser. Regole: ogni albero ha UNA tenda in una cella adiacente in orizzontale o verticale (e ogni tenda
   appartiene a un solo albero); due tende non si toccano mai, nemmeno in diagonale; i numeri a lato dicono quante tende
   ci sono in ogni riga e colonna. Il solutore e' puro e testabile in Node: `node prova_tents.js stress` (nella cartella del sito). */
(function () {
  'use strict';

  /* ---------- solutore ---------- */
  function solve(w, h, trees, rows, cols, limit, cap) {
    var N = w * h, n = trees.length, isTree = new Uint8Array(N), i, j, r, c, t;
    for (i = 0; i < n; i++) isTree[trees[i]] = 1;
    var cand = [];
    for (i = 0; i < n; i++) {
      t = trees[i]; r = (t / w) | 0; c = t % w;
      var a = [];
      if (r > 0 && !isTree[t - w]) a.push(t - w);
      if (r < h - 1 && !isTree[t + w]) a.push(t + w);
      if (c > 0 && !isTree[t - 1]) a.push(t - 1);
      if (c < w - 1 && !isTree[t + 1]) a.push(t + 1);
      cand.push(a);
    }
    var blk = new Int16Array(N), rc = new Int16Array(h), cc = new Int16Array(w);
    var asg = new Int32Array(n).fill(-1), stamp = new Uint32Array(N), st = 0;
    var rd = new Int16Array(h), cd = new Int16Array(w);
    var sols = [], seen = {}, nodes = 0, aborted = false;
    var sr = 0, sc = 0;
    for (r = 0; r < h; r++) sr += rows[r];
    for (c = 0; c < w; c++) sc += cols[c];
    if (sr !== n || sc !== n) return { sols: [], aborted: false, nodes: 0 };

    function place(cell, d) {
      var y, x, rr = (cell / w) | 0, cx = cell % w;
      for (y = Math.max(0, rr - 1); y <= Math.min(h - 1, rr + 1); y++)
        for (x = Math.max(0, cx - 1); x <= Math.min(w - 1, cx + 1); x++) blk[y * w + x] += d;
      rc[rr] += d; cc[cx] += d;
    }
    function ok(cell) { var rr = (cell / w) | 0, cx = cell % w; return !blk[cell] && rc[rr] < rows[rr] && cc[cx] < cols[cx]; }

    function rec() {
      if (aborted) return;
      if (++nodes > cap) { aborted = true; return; }
      var best = -1, bl = 99, live = null, k, l, cell, x;
      st++; rd.fill(0); cd.fill(0);
      for (k = 0; k < n; k++) {
        if (asg[k] >= 0) continue;
        l = [];
        for (x = 0; x < cand[k].length; x++) if (ok(cand[k][x])) l.push(cand[k][x]);
        if (!l.length) return;
        for (x = 0; x < l.length; x++) {
          cell = l[x];
          if (stamp[cell] !== st) { stamp[cell] = st; rd[(cell / w) | 0]++; cd[cell % w]++; }
        }
        if (l.length < bl) { bl = l.length; best = k; live = l; }
      }
      for (k = 0; k < h; k++) if (rows[k] - rc[k] > rd[k]) return;
      for (k = 0; k < w; k++) if (cols[k] - cc[k] > cd[k]) return;
      if (best < 0) {
        for (k = 0; k < h; k++) if (rc[k] !== rows[k]) return;
        for (k = 0; k < w; k++) if (cc[k] !== cols[k]) return;
        var cells = Array.prototype.slice.call(asg).sort(function (p, q) { return p - q; }), key = cells.join(',');
        if (!seen[key]) { seen[key] = 1; sols.push(cells); }
        return;
      }
      for (x = 0; x < live.length; x++) {
        asg[best] = live[x]; place(live[x], 1);
        rec();
        place(live[x], -1); asg[best] = -1;
        if (aborted || sols.length >= limit) return;
      }
    }
    rec();
    return { sols: sols, aborted: aborted, nodes: nodes };
  }
  function verdict(r) {
    if (!r.sols.length) return r.aborted ? 'unknown' : 'none';
    if (r.sols.length > 1) return 'multiple';
    return r.aborted ? 'found' : 'unique';
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = { solve: solve, verdict: verdict };
  if (typeof document === 'undefined') return;

  /* ---------- interfaccia ---------- */
  var T = window.TT_T || {};
  function $(id) { return document.getElementById(id); }
  function fmt(s, o) { return String(s).replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  function msg(kind, text) { var m = $('nt-msg'); m.className = 'nt-msg ' + kind; m.textContent = text; m.hidden = !text; }

  var host = $('tt-host');
  if (!host) return;
  var W = 8, H = 8, trees = new Uint8Array(W * H), rows = [], cols = [], tents = null, painting = null;
  function fillClues() { while (rows.length < H) rows.push(0); while (cols.length < W) cols.push(0); rows.length = H; cols.length = W; }

  var EXAMPLE = { w: 8, h: 8,
    trees: [], rows: [], cols: [] };
  if (window.TT_EXAMPLE) EXAMPLE = window.TT_EXAMPLE;

  function cellSize() {
    var avail = Math.max(240, host.clientWidth - 8);
    return Math.max(24, Math.min(46, Math.floor(avail / (W + 1.25))));
  }
  function draw() {
    fillClues();
    var b = document.createElement('div'), i, x, y, cell = cellSize();
    b.className = 'tt-board'; b.style.setProperty('--w', W); b.style.setProperty('--h', H); b.style.setProperty('--cell', cell + 'px');
    b.appendChild(document.createElement('div'));
    for (x = 0; x < W; x++) b.appendChild(clue('c', x));
    for (y = 0; y < H; y++) {
      b.appendChild(clue('r', y));
      for (x = 0; x < W; x++) {
        i = y * W + x;
        var d = document.createElement('div');
        d.className = 'tt-c' + (trees[i] ? ' tree' : '') + (tents && tents.has(i) ? ' tent' : '');
        d.dataset.i = i;
        d.textContent = trees[i] ? '🌲' : (tents && tents.has(i) ? '⛺' : '');
        b.appendChild(d);
      }
    }
    host.innerHTML = ''; host.appendChild(b);
    stats();
  }
  function clue(kind, k) {
    var inp = document.createElement('input');
    inp.type = 'text'; inp.inputMode = 'numeric'; inp.maxLength = 2; inp.autocomplete = 'off';
    inp.className = 'tt-clue ' + (kind === 'r' ? 'row' : 'col');
    inp.value = String(kind === 'r' ? rows[k] : cols[k]);
    inp.setAttribute('aria-label', (kind === 'r' ? T.rowWord : T.colWord) + ' ' + (k + 1));
    inp.onfocus = function () { inp.select(); };
    inp.oninput = function () {
      var v = parseInt(inp.value.replace(/\D/g, ''), 10);
      if (kind === 'r') rows[k] = isNaN(v) ? 0 : v; else cols[k] = isNaN(v) ? 0 : v;
      clearResult(); stats();
    };
    return inp;
  }
  function count() { var n = 0, i; for (i = 0; i < trees.length; i++) n += trees[i]; return n; }
  function sum(a) { return a.reduce(function (p, q) { return p + q; }, 0); }
  function stats() {
    $('tt-stats').textContent = fmt(T.stats, { n: count(), a: sum(rows), b: sum(cols) });
  }
  function clearResult() { if (tents) { tents = null; msg('', ''); draw2(); } }
  function draw2() { // ridisegna solo le celle (senza perdere il fuoco sugli indizi)
    var cells = host.querySelectorAll('.tt-c'), i;
    for (i = 0; i < cells.length; i++) {
      var d = cells[i], k = +d.dataset.i, tt = tents && tents.has(k);
      d.className = 'tt-c' + (trees[k] ? ' tree' : '') + (tt ? ' tent' : '');
      d.textContent = trees[k] ? '🌲' : (tt ? '⛺' : '');
    }
    stats();
  }
  function cellAt(e) {
    var el = document.elementFromPoint(e.clientX, e.clientY);
    return el && el.classList && el.classList.contains('tt-c') ? +el.dataset.i : -1;
  }
  host.addEventListener('pointerdown', function (e) {
    var i = cellAt(e);
    if (i < 0) return;
    e.preventDefault();
    if (tents) { tents = null; msg('', ''); }
    painting = trees[i] ? 0 : 1; trees[i] = painting; draw2();
    try { host.setPointerCapture(e.pointerId); } catch (_) { }
  });
  host.addEventListener('pointermove', function (e) {
    if (painting === null) return;
    var i = cellAt(e);
    if (i >= 0 && trees[i] !== painting) { trees[i] = painting; draw2(); }
  });
  function stop() { painting = null; }
  host.addEventListener('pointerup', stop); host.addEventListener('pointercancel', stop);

  function run() {
    var n = count(), a = sum(rows), b = sum(cols), i;
    tents = null;
    if (!n) { draw2(); return msg('bad', T.noTrees); }
    if (a !== n || b !== n) { draw2(); return msg('bad', fmt(T.mismatch, { n: n, a: a, b: b })); }
    var list = [];
    for (i = 0; i < trees.length; i++) if (trees[i]) list.push(i);
    var r = solve(W, H, list, rows, cols, 2, 400000), v = verdict(r);
    if (v === 'none' || v === 'unknown') { draw2(); return msg('bad', T[v]); }
    tents = new Set(r.sols[0]);
    draw2();
    msg(v === 'unique' ? 'ok' : 'warn', fmt(T[v], { w: W, h: H, n: n }));
  }

  function sizes() {
    var sw = $('tt-w'), sh = $('tt-h');
    sw.value = W; sh.value = H;
    function resize() {
      var nw = +sw.value, nh = +sh.value, nt = new Uint8Array(nw * nh), x, y;
      for (y = 0; y < Math.min(H, nh); y++) for (x = 0; x < Math.min(W, nw); x++) nt[y * nw + x] = trees[y * W + x];
      W = nw; H = nh; trees = nt; tents = null; msg('', ''); draw();
    }
    sw.onchange = resize; sh.onchange = resize;
  }
  function example() {
    var E = EXAMPLE, i;
    if (!E.trees.length) return;
    W = E.w; H = E.h; trees = new Uint8Array(W * H);
    E.trees.forEach(function (t) { trees[t] = 1; });
    rows = E.rows.slice(); cols = E.cols.slice(); tents = null; msg('', '');
    $('tt-w').value = W; $('tt-h').value = H; draw();
    run();
  }
  $('tt-go').onclick = run;
  $('tt-ex').onclick = example;
  $('tt-clear').onclick = function () { trees = new Uint8Array(W * H); rows = []; cols = []; tents = null; msg('', ''); draw(); };
  sizes(); draw();
  window.addEventListener('resize', function () { if (!host.querySelector('input:focus')) draw(); });
})();
