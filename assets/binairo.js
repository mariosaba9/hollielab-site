/* Risolutore di Binairo (Takuzu) - Hollie Lab, 16/12/2026. Tutto gira nel browser.
   Regole: ogni casella e' 0 o 1; mai tre uguali di fila (in riga o colonna); ogni riga e colonna ha tanti 0 quanti 1;
   non ci sono due righe uguali ne' due colonne uguali. Il solutore e' puro e testabile in Node: `node prova_binairo.js stress`
   (nella cartella del sito). Celle: -1 vuota, 0, 1. */
(function () {
  'use strict';

  /* ---------- solutore ---------- */
  function lineIdx(w, h, isRow, k) {
    var a = [], i;
    if (isRow) for (i = 0; i < w; i++) a.push(k * w + i); else for (i = 0; i < h; i++) a.push(i * w + k);
    return a;
  }
  /* Propaga le deduzioni obbligate. Ritorna false se c'e' una contraddizione. */
  function propagate(b, w, h, L) {
    var changed = true, li, line, n, i, c0, c1, half, a, k, other, diff, lj, un;
    while (changed) {
      changed = false;
      for (li = 0; li < L.length; li++) {
        line = L[li]; n = line.length; half = n / 2; c0 = 0; c1 = 0;
        for (i = 0; i < n; i++) { a = b[line[i]]; if (a === 0) c0++; else if (a === 1) c1++; }
        if (c0 > half || c1 > half) return false;
        if (c0 + c1 < n) {
          if (c0 === half) { for (i = 0; i < n; i++) if (b[line[i]] < 0) { b[line[i]] = 1; changed = true; } }
          else if (c1 === half) { for (i = 0; i < n; i++) if (b[line[i]] < 0) { b[line[i]] = 0; changed = true; } }
        }
        for (i = 0; i + 2 < n; i++) {
          var x = b[line[i]], y = b[line[i + 1]], z = b[line[i + 2]];
          if (x >= 0 && x === y && y === z) return false;
          if (x >= 0 && x === y && z < 0) { b[line[i + 2]] = 1 - x; changed = true; }
          else if (y >= 0 && y === z && x < 0) { b[line[i]] = 1 - y; changed = true; }
          else if (x >= 0 && x === z && y < 0) { b[line[i + 1]] = 1 - x; changed = true; }
        }
      }
      /* due righe (o colonne) uguali non sono ammesse */
      for (k = 0; k < 2; k++) {
        var base = k ? h : 0, cnt = k ? w : h;      // L e' [righe..., colonne...]
        for (li = base; li < base + cnt; li++) {
          var A = L[li], full = true;
          for (i = 0; i < A.length; i++) if (b[A[i]] < 0) { full = false; break; }
          if (!full) continue;
          for (lj = base; lj < base + cnt; lj++) {
            if (lj === li) continue;
            other = L[lj]; diff = false; un = -1; var nun = 0;
            for (i = 0; i < other.length; i++) {
              var v = b[other[i]];
              if (v < 0) { nun++; un = i; }
              else if (v !== b[A[i]]) { diff = true; break; }
            }
            if (diff) continue;
            if (nun === 0) return false;
            if (nun === 1) { b[other[un]] = 1 - b[A[un]]; changed = true; }
          }
        }
      }
    }
    return true;
  }
  /* given: array di w*h con -1/0/1. opt: {rand:true} per provare i valori in ordine casuale (generatore di prova). */
  function solve(w, h, given, limit, cap, opt) {
    var L = [], i, sols = [], nodes = 0, aborted = false, rand = opt && opt.rand;
    for (i = 0; i < h; i++) L.push(lineIdx(w, h, true, i));
    for (i = 0; i < w; i++) L.push(lineIdx(w, h, false, i));
    function rec(b) {
      if (aborted) return;
      if (++nodes > cap) { aborted = true; return; }
      if (!propagate(b, w, h, L)) return;
      var best = -1, bu = 1e9, li, k, u;
      for (li = 0; li < L.length; li++) {
        u = 0; var first = -1;
        for (k = 0; k < L[li].length; k++) if (b[L[li][k]] < 0) { u++; if (first < 0) first = L[li][k]; }
        if (u > 0 && u < bu) { bu = u; best = first; }
      }
      if (best < 0) { sols.push(Array.prototype.slice.call(b)); return; }
      var vals = (rand && Math.random() < .5) ? [1, 0] : [0, 1], v;
      for (k = 0; k < 2; k++) {
        v = vals[k];
        var nb = Int8Array.from(b); nb[best] = v;
        rec(nb);
        if (aborted || sols.length >= limit) return;
      }
    }
    rec(Int8Array.from(given));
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
  var T = window.BN_T || {};
  function $(id) { return document.getElementById(id); }
  function fmt(s, o) { return String(s).replace(/\{(\w+)\}/g, function (_, k) { return o[k]; }); }
  function msg(kind, text) { var m = $('nt-msg'); m.className = 'nt-msg ' + kind; m.textContent = text; m.hidden = !text; }

  var host = $('bn-host');
  if (!host) return;
  var W = 8, H = 8, g = new Int8Array(W * H).fill(-1), res = null;

  function cellSize() {
    var avail = Math.max(240, host.clientWidth - 8);
    return Math.max(18, Math.min(46, Math.floor((avail - (W - 1) * 3) / W)));
  }
  function draw() {
    var b = document.createElement('div'), i, d, cell = cellSize();
    b.className = 'bn-board'; b.style.setProperty('--w', W); b.style.setProperty('--cell', cell + 'px');
    for (i = 0; i < W * H; i++) {
      d = document.createElement('button');
      d.type = 'button'; d.dataset.i = i; b.appendChild(d);
    }
    host.innerHTML = ''; host.appendChild(b);
    paint();
  }
  function paint() {
    var cells = host.querySelectorAll('.bn-board button'), i, k, s, r;
    for (i = 0; i < cells.length; i++) {
      k = +cells[i].dataset.i;
      if (g[k] >= 0) { cells[i].className = 'bn-c v' + g[k]; cells[i].textContent = g[k]; }
      else if (res && res[k] >= 0) { cells[i].className = 'bn-c s v' + res[k]; cells[i].textContent = res[k]; }
      else { cells[i].className = 'bn-c'; cells[i].textContent = ''; }
      cells[i].setAttribute('aria-label', T.cell + ' ' + (((k / W) | 0) + 1) + ',' + (k % W + 1));
    }
    s = 0; for (i = 0; i < g.length; i++) if (g[i] >= 0) s++;
    $('bn-stats').textContent = fmt(T.stats, { n: s, t: W * H });
  }
  function clearResult() { if (res) { res = null; msg('', ''); } }
  host.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('button') : null;
    if (!el || el.dataset.i === undefined) return;
    var k = +el.dataset.i;
    clearResult();
    g[k] = g[k] < 0 ? 0 : (g[k] === 0 ? 1 : -1);
    paint();
  });

  function run() {
    var r, v, i;
    res = null; msg('', '');
    r = solve(W, H, g, 2, 300000); v = verdict(r);
    if (v === 'none' || v === 'unknown') { paint(); return msg('bad', T[v]); }
    res = r.sols[0]; paint();
    var empty = 0; for (i = 0; i < g.length; i++) if (g[i] < 0) empty++;
    msg(v === 'unique' ? 'ok' : 'warn', fmt(T[v], { n: empty }));
  }
  function sizes() {
    var sw = $('bn-w'), sh = $('bn-h');
    sw.value = W; sh.value = H;
    function resize() {
      var nw = +sw.value, nh = +sh.value, ng = new Int8Array(nw * nh).fill(-1), x, y;
      for (y = 0; y < Math.min(H, nh); y++) for (x = 0; x < Math.min(W, nw); x++) ng[y * nw + x] = g[y * W + x];
      W = nw; H = nh; g = ng; res = null; msg('', ''); draw();
    }
    sw.onchange = resize; sh.onchange = resize;
  }
  function example() {
    var E = window.BN_EXAMPLE;
    if (!E) return;
    W = E.w; H = E.h; g = Int8Array.from(E.cells.split('').map(function (c) { return c === '.' ? -1 : +c; }));
    res = null; msg('', '');
    $('bn-w').value = W; $('bn-h').value = H; draw(); run();
  }
  $('bn-go').onclick = run;
  $('bn-ex').onclick = example;
  $('bn-clear').onclick = function () { g = new Int8Array(W * H).fill(-1); res = null; msg('', ''); draw(); };
  sizes(); draw();
  window.addEventListener('resize', draw);
})();
