/* Baochat: khu trò chơi ngoại tuyến. Mọi thứ chạy ngay trên máy, không cần mạng. */
(function () {
'use strict';
var G = [];
var BEST_KEY = 'bc_games_best';
function loadBest() { try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); } catch (e) { return {}; } }
function saveBest(o) { try { localStorage.setItem(BEST_KEY, JSON.stringify(o)); } catch (e) {} }
function R(n) { return Math.floor(Math.random() * n); }
function pick(a) { return a[R(a.length)]; }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = R(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function game(id, cat, ic, name, desc, fn, low) { G.push({ id: id, cat: cat, ic: ic, name: name, desc: desc, fn: fn, low: !!low }); }

// Ngữ cảnh của một ván: gom mọi listener/timer để dọn sạch khi thoát.
function mkCtx(def, host, statEl) {
  var d = [];
  var c = {
    host: host,
    st: function (t) { statEl.textContent = t; },
    on: function (t, e, f, o) { t.addEventListener(e, f, o); d.push(function () { t.removeEventListener(e, f, o); }); },
    every: function (f, ms) { var id = setInterval(f, ms); d.push(function () { clearInterval(id); }); return id; },
    after: function (f, ms) { var id = setTimeout(f, ms); d.push(function () { clearTimeout(id); }); return id; },
    frame: function (f) {
      var run = true, last = performance.now();
      var t = function (n) { if (!run) return; var dt = Math.min(0.05, (n - last) / 1000); last = n; f(dt); if (run) requestAnimationFrame(t); };
      requestAnimationFrame(t);
      d.push(function () { run = false; });
      return { stop: function () { run = false; } };
    },
    bestVal: function () { var v = loadBest()[def.id]; return v === undefined ? null : v; },
    best: function (v) {
      var o = loadBest(), cur = o[def.id];
      var better = cur === undefined || (def.low ? v < cur : v > cur);
      if (better) { o[def.id] = v; saveBest(o); }
      return better;
    },
    el: function (tag, cls, html, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; (parent || host).appendChild(e); return e; },
    btn: function (label, fn, cls, parent) { var b = c.el('button', 'b ' + (cls || ''), label, parent); b.onclick = fn; return b; },
    canvas: function (w, h) {
      var cv = c.el('canvas', 'cv'); cv.width = w; cv.height = h; cv.style.aspectRatio = w + '/' + h;
      return { cv: cv, g: cv.getContext('2d') };
    },
    swipe: function (el, fn) {
      var x0 = 0, y0 = 0;
      c.on(el, 'touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
      c.on(el, 'touchend', function (e) {
        var t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U'));
      }, { passive: true });
    },
    pad: function (fn, extra) {
      var p = c.el('div', 'pad');
      [['↑', 'U'], ['←', 'L'], ['↓', 'D'], ['→', 'R']].forEach(function (a) { var b = c.el('button', 'b pb pb' + a[1], a[0], p); b.onpointerdown = function (e) { e.preventDefault(); fn(a[1]); }; });
      if (extra) { var b = c.el('button', 'b pb pbA', extra[0], p); b.onpointerdown = function (e) { e.preventDefault(); extra[1](); }; }
      return p;
    },
    keys: function (fn) {
      c.on(window, 'keydown', function (e) {
        var m = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R', W: 'U', S: 'D', A: 'L', D: 'R' }[e.key];
        if (m) { e.preventDefault(); fn(m); } else if (e.key === ' ') { e.preventDefault(); fn('A'); }
      });
    },
    msg: function (html) { var m = host.querySelector('.msg'); if (!m) m = c.el('div', 'msg'); m.innerHTML = html; return m; },
    dispose: function () { d.forEach(function (f) { f(); }); d = []; host.innerHTML = ''; },
  };
  return c;
}

// ================= CỜ & BÀN =================
function grid(c, n, cls) { var g = c.el('div', 'grid ' + (cls || '')); g.style.gridTemplateColumns = 'repeat(' + n + ',1fr)'; return g; }

game('ttt', 'cờ', '⭕', 'Cờ ca-rô 3×3', 'Đấu với máy chơi hoàn hảo. Hoà là đã giỏi.', function (c) {
  var b = Array(9).fill(''), over = false, L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  function win(b, p) { return L.some(function (l) { return l.every(function (i) { return b[i] === p; }); }); }
  function mm(b, p) {
    if (win(b, 'O')) return 1; if (win(b, 'X')) return -1; if (b.every(Boolean)) return 0;
    var best = p === 'O' ? -2 : 2;
    for (var i = 0; i < 9; i++) if (!b[i]) { b[i] = p; var s = mm(b, p === 'O' ? 'X' : 'O'); b[i] = ''; best = p === 'O' ? Math.max(best, s) : Math.min(best, s); }
    return best;
  }
  var g = grid(c, 3, 'ttt'), cells = [];
  function draw() { cells.forEach(function (e, i) { e.textContent = b[i]; e.className = 'cell ' + (b[i] === 'X' ? 'cx' : b[i] === 'O' ? 'co' : ''); }); }
  function end() {
    if (win(b, 'X')) { over = true; c.best((c.bestVal() || 0) + 1); c.st('Bạn thắng! 🎉'); } else if (win(b, 'O')) { over = true; c.st('Máy thắng'); } else if (b.every(Boolean)) { over = true; c.st('Hoà'); }
  }
  for (var i = 0; i < 9; i++) (function (i) { var e = c.el('button', 'cell', '', g); cells.push(e); e.onclick = function () {
    if (over || b[i]) return; b[i] = 'X'; end(); if (!over) {
      var bs = -2, mv = []; for (var k = 0; k < 9; k++) if (!b[k]) { b[k] = 'O'; var s = mm(b, 'X'); b[k] = ''; if (s > bs) { bs = s; mv = [k]; } else if (s === bs) mv.push(k); }
      b[pick(mv)] = 'O'; end();
    } draw();
  }; })(i);
  c.st('Bạn là X, đi trước. Số ván thắng: ' + (c.bestVal() || 0));
});

game('gomoku', 'cờ', '⚫', 'Cờ caro 5 quân', 'Xếp 5 quân liên tiếp trên bàn 11×11 trước máy.', function (c) {
  var N = 11, b = []; for (var i = 0; i < N * N; i++) b.push(0);
  var over = false, D = [[1, 0], [0, 1], [1, 1], [1, -1]];
  function at(x, y) { return x < 0 || y < 0 || x >= N || y >= N ? -1 : b[y * N + x]; }
  function line(x, y, p) {
    var tot = 0;
    D.forEach(function (d) {
      var n = 1, open = 0;
      for (var s = -1; s <= 1; s += 2) { var k = 1; while (at(x + d[0] * k * s, y + d[1] * k * s) === p) { n++; k++; } if (at(x + d[0] * k * s, y + d[1] * k * s) === 0) open++; }
      if (n >= 5) tot += 100000; else if (n === 4) tot += open === 2 ? 10000 : open === 1 ? 1000 : 0; else if (n === 3) tot += open === 2 ? 1000 : open === 1 ? 100 : 0; else if (n === 2) tot += open === 2 ? 100 : open === 1 ? 10 : 0; else tot += 1;
    });
    return tot;
  }
  function won(x, y, p) { return D.some(function (d) { var n = 1; for (var s = -1; s <= 1; s += 2) { var k = 1; while (at(x + d[0] * k * s, y + d[1] * k * s) === p) { n++; k++; } } return n >= 5; }); }
  var g = grid(c, N, 'gomoku'), cells = [];
  function draw() { cells.forEach(function (e, i) { e.textContent = b[i] === 1 ? '●' : b[i] === 2 ? '○' : ''; e.className = 'cell sm ' + (b[i] === 1 ? 'cx' : 'co'); }); }
  function ai() {
    var best = -1, mv = [];
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) if (!b[y * N + x]) { var s = line(x, y, 2) * 1.05 + line(x, y, 1); if (s > best) { best = s; mv = [[x, y]]; } else if (s === best) mv.push([x, y]); }
    var m = pick(mv); b[m[1] * N + m[0]] = 2; if (won(m[0], m[1], 2)) { over = true; c.st('Máy thắng'); }
  }
  for (var i = 0; i < N * N; i++) (function (i) { var e = c.el('button', 'cell sm', '', g); cells.push(e); e.onclick = function () {
    if (over || b[i]) return; var x = i % N, y = Math.floor(i / N); b[i] = 1;
    if (won(x, y, 1)) { over = true; c.best((c.bestVal() || 0) + 1); c.st('Bạn thắng! 🎉'); } else { if (b.every(Boolean)) { over = true; c.st('Hoà'); } else ai(); }
    draw();
  }; })(i);
  c.st('Bạn cầm ● đi trước. Thắng: ' + (c.bestVal() || 0));
});

game('c4', 'cờ', '🔴', 'Bốn quân liền', 'Thả quân vào cột, nối bốn quân thẳng hàng trước máy.', function (c) {
  var W = 7, H = 6, b = []; for (var i = 0; i < W * H; i++) b.push(0);
  var over = false, g = grid(c, W, 'c4'), cells = [];
  function drop(b, col, p) { for (var r = H - 1; r >= 0; r--) if (!b[r * W + col]) { b[r * W + col] = p; return r; } return -1; }
  function four(b, p) {
    for (var r = 0; r < H; r++) for (var cc = 0; cc < W; cc++) [[1, 0], [0, 1], [1, 1], [1, -1]].forEach(function () { });
    var D = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (var r2 = 0; r2 < H; r2++) for (var c2 = 0; c2 < W; c2++) for (var k = 0; k < 4; k++) {
      var ok = true; for (var s = 0; s < 4; s++) { var x = c2 + D[k][0] * s, y = r2 + D[k][1] * s; if (x < 0 || y < 0 || x >= W || y >= H || b[y * W + x] !== p) { ok = false; break; } }
      if (ok) return true;
    }
    return false;
  }
  function score(b) {
    var s = 0; for (var r = 0; r < H; r++) if (b[r * W + 3] === 2) s += 3; else if (b[r * W + 3] === 1) s -= 3;
    var D = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (var r2 = 0; r2 < H; r2++) for (var c2 = 0; c2 < W; c2++) for (var k = 0; k < 4; k++) {
      var a = 0, h = 0, e = 0, ok = true; for (var q = 0; q < 4; q++) { var x = c2 + D[k][0] * q, y = r2 + D[k][1] * q; if (x < 0 || y < 0 || x >= W || y >= H) { ok = false; break; } var v = b[y * W + x]; if (v === 2) a++; else if (v === 1) h++; else e++; }
      if (!ok) continue; if (a === 3 && e === 1) s += 5; else if (a === 2 && e === 2) s += 2; if (h === 3 && e === 1) s -= 6; else if (h === 2 && e === 2) s -= 2;
    }
    return s;
  }
  function mm(b, d, al, be, mx) {
    if (four(b, 2)) return 10000 + d; if (four(b, 1)) return -10000 - d; if (d === 0 || b.every(Boolean)) return score(b);
    var best = mx ? -1e9 : 1e9;
    for (var col = 0; col < W; col++) { if (b[col]) continue; var r = drop(b, col, mx ? 2 : 1); var v = mm(b, d - 1, al, be, !mx); b[r * W + col] = 0; if (mx) { best = Math.max(best, v); al = Math.max(al, v); } else { best = Math.min(best, v); be = Math.min(be, v); } if (be <= al) break; }
    return best;
  }
  function draw() { cells.forEach(function (e, i) { e.className = 'cell disc ' + (b[i] === 1 ? 'd1' : b[i] === 2 ? 'd2' : ''); }); }
  for (var i2 = 0; i2 < W * H; i2++) (function (i) { var e = c.el('button', 'cell disc', '', g); cells.push(e); e.onclick = function () {
    if (over) return; var col = i % W; if (drop(b, col, 1) < 0) return;
    if (four(b, 1)) { over = true; c.best((c.bestVal() || 0) + 1); c.st('Bạn thắng! 🎉'); }
    else if (b.every(Boolean)) { over = true; c.st('Hoà'); }
    else { var bs = -1e9, mv = []; for (var k = 0; k < W; k++) { if (b[k]) continue; var r = drop(b, k, 2); var v = mm(b, 4, -1e9, 1e9, false); b[r * W + k] = 0; if (v > bs) { bs = v; mv = [k]; } else if (v === bs) mv.push(k); } drop(b, pick(mv), 2); if (four(b, 2)) { over = true; c.st('Máy thắng'); } else if (b.every(Boolean)) { over = true; c.st('Hoà'); } }
    draw();
  }; })(i2);
  c.st('Bạn là quân đỏ. Thắng: ' + (c.bestVal() || 0));
});

game('reversi', 'cờ', '⚪', 'Cờ lật Othello', 'Kẹp quân đối phương để lật màu. Nhiều quân hơn là thắng.', function (c) {
  var N = 8, b = []; for (var i = 0; i < 64; i++) b.push(0); b[27] = 2; b[36] = 2; b[28] = 1; b[35] = 1;
  var D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], over = false;
  function flips(b, x, y, p) {
    var out = []; if (b[y * N + x]) return out;
    D.forEach(function (d) { var t = [], k = 1; for (;;) { var xx = x + d[0] * k, yy = y + d[1] * k; if (xx < 0 || yy < 0 || xx >= N || yy >= N) { t = []; break; } var v = b[yy * N + xx]; if (v === 0) { t = []; break; } if (v === p) break; t.push(yy * N + xx); k++; } out = out.concat(t); });
    return out;
  }
  function moves(p) { var m = []; for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { var f = flips(b, x, y, p); if (f.length) m.push({ x: x, y: y, f: f }); } return m; }
  var g = grid(c, N, 'rev'), cells = [];
  function cnt(p) { return b.filter(function (v) { return v === p; }).length; }
  function draw() {
    var mv = moves(1).map(function (m) { return m.y * N + m.x; });
    cells.forEach(function (e, i) { e.className = 'cell rv ' + (b[i] === 1 ? 'd1' : b[i] === 2 ? 'dw' : mv.indexOf(i) >= 0 && !over ? 'hint' : ''); });
    c.st('Bạn ⚫ ' + cnt(1) + ' - ' + cnt(2) + ' ⚪ Máy');
  }
  function apply(m, p) { m.f.forEach(function (i) { b[i] = p; }); b[m.y * N + m.x] = p; }
  function aiTurn() {
    var m = moves(2); if (!m.length) return false;
    m.forEach(function (q) { var corner = (q.x === 0 || q.x === 7) && (q.y === 0 || q.y === 7); q.s = q.f.length + (corner ? 10 : 0); });
    m.sort(function (a, z) { return z.s - a.s; }); apply(m[0], 2); return true;
  }
  function check() {
    if (!moves(1).length && !moves(2).length) { over = true; var a = cnt(1), z = cnt(2); if (a > z) { c.best((c.bestVal() || 0) + 1); } draw(); c.st('Kết thúc: ' + a + ' - ' + z + (a > z ? ' Bạn thắng! 🎉' : a < z ? ' Máy thắng' : ' Hoà')); return true; } return false;
  }
  for (var i3 = 0; i3 < 64; i3++) (function (i) { var e = c.el('button', 'cell rv', '', g); cells.push(e); e.onclick = function () {
    if (over) return; var x = i % N, y = Math.floor(i / N), f = flips(b, x, y, 1); if (!f.length) return;
    apply({ x: x, y: y, f: f }, 1); draw();
    (function reply() { if (check()) return; if (!moves(2).length) { draw(); return; } c.after(function () { aiTurn(); draw(); if (!moves(1).length && moves(2).length) { c.st('Bạn hết nước, máy đi tiếp…'); c.after(function () { aiTurn(); draw(); check(); }, 500); } else check(); }, 350); })();
  }; })(i3);
  draw();
});

game('mines', 'cờ', '💣', 'Dò mìn', 'Bàn 9×9 có 10 quả mìn. Mở hết ô an toàn càng nhanh càng tốt.', function (c) {
  var N = 9, M = 10, mine = [], open = [], flag = [], num = [], started = false, over = false, t0 = 0, fm = false, left = N * N - M;
  for (var i = 0; i < N * N; i++) { mine.push(0); open.push(0); flag.push(0); num.push(0); }
  var bar = c.el('div', 'row'); var fb = c.btn('🚩 Đặt cờ: tắt', function () { fm = !fm; fb.textContent = '🚩 Đặt cờ: ' + (fm ? 'bật' : 'tắt'); }, '', bar);
  var g = grid(c, N, 'mines'), cells = [];
  function nb(i) { var x = i % N, y = Math.floor(i / N), o = []; for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; var xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < N && yy < N) o.push(yy * N + xx); } return o; }
  function draw() { cells.forEach(function (e, i) { e.className = 'cell mn' + (open[i] ? ' op' : ''); e.textContent = flag[i] && !open[i] ? '🚩' : open[i] ? (mine[i] ? '💥' : num[i] || '') : ''; if (open[i] && num[i]) e.dataset.n = num[i]; }); }
  function reveal(i) { if (open[i] || flag[i]) return; open[i] = 1; if (mine[i]) return; left--; if (!num[i]) nb(i).forEach(reveal); }
  for (var i4 = 0; i4 < N * N; i4++) (function (i) { var e = c.el('button', 'cell mn', '', g); cells.push(e);
    e.onclick = function () {
      if (over) return;
      if (fm) { if (!open[i]) flag[i] = flag[i] ? 0 : 1; draw(); return; }
      if (flag[i]) return;
      if (!started) { started = true; t0 = Date.now(); var p = shuffle(Array.from({ length: N * N }, function (_, k) { return k; }).filter(function (k) { return k !== i && nb(i).indexOf(k) < 0; })).slice(0, M); p.forEach(function (k) { mine[k] = 1; }); for (var k = 0; k < N * N; k++) num[k] = nb(k).filter(function (q) { return mine[q]; }).length; }
      reveal(i);
      if (mine[i]) { over = true; for (var k2 = 0; k2 < N * N; k2++) if (mine[k2]) open[k2] = 1; c.st('Nổ mìn! 💥'); }
      else if (left === 0) { over = true; var s = Math.round((Date.now() - t0) / 1000); c.st('Thắng sau ' + s + ' giây! 🎉' + (c.best(s) ? ' Kỷ lục mới!' : '')); }
      draw();
    };
    e.oncontextmenu = function (ev) { ev.preventDefault(); if (!over && !open[i]) { flag[i] = flag[i] ? 0 : 1; draw(); } };
  })(i4);
  c.st('Chuột phải hoặc nút 🚩 để cắm cờ. Kỷ lục: ' + (c.bestVal() === null ? '—' : c.bestVal() + ' giây'));
}, true);

game('2048', 'cờ', '🔢', '2048', 'Trượt và gộp các ô giống nhau để đạt 2048.', function (c) {
  var N = 4, b = Array(16).fill(0), score = 0, over = false;
  function add() { var e = []; b.forEach(function (v, i) { if (!v) e.push(i); }); if (e.length) b[pick(e)] = Math.random() < 0.9 ? 2 : 4; }
  add(); add();
  var g = grid(c, N, 't48'), cells = []; for (var i = 0; i < 16; i++) cells.push(c.el('div', 'cell t', '', g));
  function draw() { cells.forEach(function (e, i) { e.textContent = b[i] || ''; e.dataset.v = b[i]; }); c.st('Điểm ' + score + ' · Cao nhất ' + (c.bestVal() || 0)); }
  function slide(row) { var a = row.filter(Boolean), o = []; for (var i = 0; i < a.length; i++) { if (a[i] === a[i + 1]) { o.push(a[i] * 2); score += a[i] * 2; i++; } else o.push(a[i]); } while (o.length < N) o.push(0); return o; }
  function move(d) {
    if (over) return; var old = b.join(), nb = b.slice();
    for (var k = 0; k < N; k++) { var idx = []; for (var j = 0; j < N; j++) idx.push(d === 'L' || d === 'R' ? k * N + j : j * N + k); if (d === 'R' || d === 'D') idx.reverse(); var r = slide(idx.map(function (i) { return nb[i]; })); idx.forEach(function (i, q) { nb[i] = r[q]; }); }
    b = nb; if (b.join() === old) return; add(); c.best(score); draw();
    var can = b.some(function (v) { return !v; }) || b.some(function (v, i) { return (i % N < N - 1 && v === b[i + 1]) || (i < 12 && v === b[i + 4]); });
    if (!can) { over = true; c.st('Hết nước đi. Điểm ' + score); }
  }
  c.keys(move); c.swipe(g, move); draw();
});

game('sudoku', 'cờ', '🔟', 'Sudoku', 'Điền số 1–9 sao cho mỗi hàng, cột và khối 3×3 không trùng.', function (c) {
  var S = Array(81).fill(0);
  function ok(b, i, v) { var r = Math.floor(i / 9), cc = i % 9; for (var k = 0; k < 9; k++) { if (b[r * 9 + k] === v && r * 9 + k !== i) return false; if (b[k * 9 + cc] === v && k * 9 + cc !== i) return false; } var br = r - r % 3, bc = cc - cc % 3; for (var y = 0; y < 3; y++) for (var x = 0; x < 3; x++) { var j = (br + y) * 9 + bc + x; if (b[j] === v && j !== i) return false; } return true; }
  function fill(i) { if (i === 81) return true; var o = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]); for (var k = 0; k < 9; k++) if (ok(S, i, o[k])) { S[i] = o[k]; if (fill(i + 1)) return true; S[i] = 0; } return false; }
  fill(0);
  var fixed = S.map(function () { return true; }); shuffle(Array.from({ length: 81 }, function (_, i) { return i; })).slice(0, 44).forEach(function (i) { fixed[i] = false; });
  var b = S.map(function (v, i) { return fixed[i] ? v : 0; }), sel = -1, t0 = Date.now(), done = false;
  var g = grid(c, 9, 'sdk'), cells = [];
  function bad(i) { return b[i] && !ok(b, i, b[i]); }
  function draw() { cells.forEach(function (e, i) { e.textContent = b[i] || ''; e.className = 'cell sd' + (fixed[i] ? ' fx' : '') + (i === sel ? ' sel' : '') + (bad(i) ? ' bad' : '') + ((i % 9) % 3 === 2 && i % 9 !== 8 ? ' br' : '') + (Math.floor(i / 9) % 3 === 2 && i < 72 ? ' bb' : ''); }); }
  for (var i5 = 0; i5 < 81; i5++) (function (i) { var e = c.el('button', 'cell sd', '', g); cells.push(e); e.onclick = function () { sel = i; draw(); }; })(i5);
  function put(v) {
    if (sel < 0 || fixed[sel] || done) return; b[sel] = v; draw();
    if (b.every(function (x, i) { return x && ok(b, i, x); })) { done = true; var s = Math.round((Date.now() - t0) / 1000); c.st('Hoàn thành sau ' + s + ' giây! 🎉' + (c.best(s) ? ' Kỷ lục mới!' : '')); }
  }
  var p = c.el('div', 'row'); for (var v = 1; v <= 9; v++) (function (v) { c.btn(String(v), function () { put(v); }, 'sq', p); })(v);
  c.btn('Xoá', function () { put(0); }, '', p);
  c.btn('Gợi ý', function () { if (sel >= 0 && !fixed[sel]) put(S[sel]); }, '', p);
  c.on(window, 'keydown', function (e) { if (/^[1-9]$/.test(e.key)) put(+e.key); else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') put(0); });
  c.st('Chọn ô rồi chọn số. Kỷ lục: ' + (c.bestVal() === null ? '—' : c.bestVal() + ' giây')); draw();
}, true);

game('slide', 'cờ', '🧩', 'Xếp số 15', 'Trượt các ô về đúng thứ tự 1 đến 15.', function (c) {
  var N = 4, b = []; for (var i = 1; i < 16; i++) b.push(i); b.push(0);
  var e = 15; for (var k = 0; k < 300; k++) { var n = []; var x = e % 4, y = Math.floor(e / 4); if (x > 0) n.push(e - 1); if (x < 3) n.push(e + 1); if (y > 0) n.push(e - 4); if (y < 3) n.push(e + 4); var m = pick(n); b[e] = b[m]; b[m] = 0; e = m; }
  var moves = 0, done = false, g = grid(c, N, 'sl'), cells = [];
  function draw() { cells.forEach(function (el, i) { el.textContent = b[i] || ''; el.className = 'cell sl' + (b[i] ? '' : ' empty'); }); c.st('Số bước: ' + moves + ' · Kỷ lục ' + (c.bestVal() === null ? '—' : c.bestVal())); }
  for (var i6 = 0; i6 < 16; i6++) (function (i) { var el = c.el('button', 'cell sl', '', g); cells.push(el); el.onclick = function () {
    if (done) return; var z = b.indexOf(0), dx = Math.abs(i % 4 - z % 4), dy = Math.abs(Math.floor(i / 4) - Math.floor(z / 4)); if (dx + dy !== 1) return;
    b[z] = b[i]; b[i] = 0; moves++; draw(); if (b.slice(0, 15).every(function (v, q) { return v === q + 1; })) { done = true; c.st('Xong sau ' + moves + ' bước! 🎉' + (c.best(moves) ? ' Kỷ lục mới!' : '')); }
  }; })(i6);
  draw();
}, true);

game('lights', 'cờ', '💡', 'Tắt đèn', 'Bấm một ô sẽ đảo trạng thái nó và 4 ô kề bên. Tắt hết đèn để thắng.', function (c) {
  var N = 5, b = Array(25).fill(0), moves = 0, done = false;
  function tog(i, real) { var x = i % N, y = Math.floor(i / N);[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var xx = x + d[0], yy = y + d[1]; if (xx >= 0 && yy >= 0 && xx < N && yy < N) b[yy * N + xx] ^= 1; }); }
  for (var k = 0; k < 14; k++) tog(R(25));
  if (!b.some(Boolean)) tog(12);
  var g = grid(c, N, 'lo'), cells = [];
  function draw() { cells.forEach(function (e, i) { e.className = 'cell lt' + (b[i] ? ' on' : ''); }); c.st('Số lần bấm: ' + moves); }
  for (var i7 = 0; i7 < 25; i7++) (function (i) { var e = c.el('button', 'cell lt', '', g); cells.push(e); e.onclick = function () { if (done) return; tog(i); moves++; draw(); if (!b.some(Boolean)) { done = true; c.st('Tắt hết sau ' + moves + ' lần! 🎉' + (c.best(moves) ? ' Kỷ lục mới!' : '')); } }; })(i7);
  draw();
}, true);

game('memory', 'cờ', '🃏', 'Lật thẻ ghép đôi', 'Tìm các cặp biểu tượng giống nhau với ít lượt nhất.', function (c) {
  var em = shuffle(['🍎', '🍌', '🍇', '🍓', '🍉', '🍍', '🥝', '🍒']), cards = shuffle(em.concat(em)), open = [], found = 0, moves = 0, lock = false;
  var g = grid(c, 4, 'mem'), cells = [];
  function draw() { cells.forEach(function (e, i) { var on = open.indexOf(i) >= 0 || cards[i] === null; e.className = 'cell mm' + (on ? ' on' : ''); e.textContent = on ? (cards[i] || e.dataset.s) : '?'; }); c.st('Lượt: ' + moves + ' · Kỷ lục ' + (c.bestVal() === null ? '—' : c.bestVal())); }
  var keep = cards.slice();
  for (var i8 = 0; i8 < 16; i8++) (function (i) { var e = c.el('button', 'cell mm', '?', g); cells.push(e); e.dataset.s = keep[i]; e.onclick = function () {
    if (lock || open.indexOf(i) >= 0 || cards[i] === null) return; open.push(i); draw();
    if (open.length === 2) { moves++; lock = true; var a = open[0], z = open[1]; c.after(function () { if (keep[a] === keep[z]) { cards[a] = null; cards[z] = null; found++; } open = []; lock = false; draw(); if (found === 8) c.st('Xong sau ' + moves + ' lượt! 🎉' + (c.best(moves) ? ' Kỷ lục mới!' : '')); }, 650); }
  }; })(i8);
  draw();
}, true);

game('simon', 'cờ', '🎵', 'Simon nhớ màu', 'Nhìn dãy màu sáng lên rồi nhắc lại đúng thứ tự.', function (c) {
  var seq = [], pos = 0, play = false, lvl = 0, AC = null;
  function beep(f) { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); var o = AC.createOscillator(), gg = AC.createGain(); o.frequency.value = f; gg.gain.value = 0.08; o.connect(gg); gg.connect(AC.destination); o.start(); o.stop(AC.currentTime + 0.22); } catch (e) {} }
  var F = [262, 330, 392, 523], g = grid(c, 2, 'sim'), pads = [];
  function flash(i) { pads[i].classList.add('lit'); beep(F[i]); c.after(function () { pads[i].classList.remove('lit'); }, 320); }
  function next() { seq.push(R(4)); pos = 0; play = false; lvl = seq.length; c.st('Màn ' + lvl + ' — xem kỹ…'); seq.forEach(function (s, k) { c.after(function () { flash(s); }, 700 + k * 600); }); c.after(function () { play = true; c.st('Đến lượt bạn (' + lvl + ' bước)'); }, 700 + seq.length * 600); }
  for (var i9 = 0; i9 < 4; i9++) (function (i) { var e = c.el('button', 'cell sp sp' + i, '', g); pads.push(e); e.onclick = function () {
    if (!play) return; flash(i); if (seq[pos] !== i) { play = false; c.st('Sai rồi! Bạn đạt màn ' + (lvl - 1) + '.' + (c.best(lvl - 1) ? ' Kỷ lục mới!' : '')); return; }
    pos++; if (pos === seq.length) { play = false; c.after(next, 800); }
  }; })(i9);
  c.btn('Bắt đầu', function () { seq = []; next(); }, 'pri');
  c.st('Bấm Bắt đầu. Kỷ lục: màn ' + (c.bestVal() || 0));
});

game('hangman', 'cờ', '🔤', 'Treo cổ đoán chữ', 'Đoán từ tiếng Anh bí mật trước khi hết 7 lần sai.', function (c) {
  var W = ['PLANET', 'GARDEN', 'ROCKET', 'BRIDGE', 'CASTLE', 'DRAGON', 'FOREST', 'GUITAR', 'ISLAND', 'JUNGLE', 'LANTERN', 'MIRROR', 'OCEAN', 'PIRATE', 'PUZZLE', 'RAINBOW', 'SILVER', 'TEMPLE', 'WINTER', 'VOLCANO', 'CAMERA', 'BALLOON', 'COMPASS', 'DESERT'];
  var w = pick(W), got = [], bad = 0, done = false;
  var wd = c.el('div', 'word'), kb = c.el('div', 'kb');
  function draw() { wd.textContent = w.split('').map(function (ch) { return got.indexOf(ch) >= 0 || done ? ch : '_'; }).join(' '); c.st('Sai: ' + bad + '/7 · ' + '❤'.repeat(7 - bad)); }
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach(function (ch) { var b = c.btn(ch, function () {
    if (done || got.indexOf(ch) >= 0) return; got.push(ch); b.disabled = true; if (w.indexOf(ch) < 0) bad++;
    if (bad >= 7) { done = true; draw(); c.st('Thua! Từ đó là ' + w); return; }
    if (w.split('').every(function (x) { return got.indexOf(x) >= 0; })) { done = true; c.st('Đúng rồi: ' + w + ' 🎉'); c.best((c.bestVal() || 0) + 1); return; }
    draw();
  }, 'sq', kb); });
  draw();
});

game('wordle', 'cờ', '🟩', 'Đoán từ 5 chữ', 'Đoán từ tiếng Anh 5 chữ cái trong 6 lần. Xanh: đúng chỗ, vàng: sai chỗ.', function (c) {
  var W = ['APPLE', 'BRAVE', 'CRANE', 'DREAM', 'EAGLE', 'FLAME', 'GRAPE', 'HOUSE', 'IMAGE', 'JOKER', 'KNIFE', 'LEMON', 'MUSIC', 'NIGHT', 'OCEAN', 'PIANO', 'QUEEN', 'RIVER', 'STONE', 'TIGER', 'UNION', 'VIVID', 'WATER', 'YOUTH', 'ZEBRA', 'CLOUD', 'DANCE', 'EARTH', 'FRESH', 'GLASS', 'HEART', 'LIGHT', 'MONEY', 'NORTH', 'PLANT', 'SMILE', 'TRAIN', 'WORLD', 'BEACH', 'CHAIR'];
  var ans = pick(W), rows = [], cur = '', done = false;
  var bd = c.el('div', 'wd'), kb = c.el('div', 'kb');
  function draw() {
    var h = '';
    for (var r = 0; r < 6; r++) { h += '<div class="wr">'; for (var i = 0; i < 5; i++) { var ch = '', cl = ''; if (r < rows.length) { ch = rows[r][0][i]; cl = rows[r][1][i]; } else if (r === rows.length) ch = cur[i] || ''; h += '<span class="wl ' + cl + '">' + ch + '</span>'; } h += '</div>'; }
    bd.innerHTML = h;
  }
  function score(g) { var res = Array(5).fill('x'), pool = ans.split(''); for (var i = 0; i < 5; i++) if (g[i] === ans[i]) { res[i] = 'g'; pool[i] = null; } for (var j = 0; j < 5; j++) if (res[j] !== 'g') { var k = pool.indexOf(g[j]); if (k >= 0) { res[j] = 'y'; pool[k] = null; } } return res; }
  function enter() { if (done || cur.length < 5) return; var s = score(cur); rows.push([cur, s]); if (cur === ans) { done = true; c.st('Đúng rồi sau ' + rows.length + ' lần! 🎉'); c.best((c.bestVal() || 0) + 1); } else if (rows.length >= 6) { done = true; c.st('Hết lượt. Từ đó là ' + ans); } cur = ''; draw(); }
  function key(ch) { if (done) return; if (ch === '⏎') enter(); else if (ch === '⌫') cur = cur.slice(0, -1); else if (cur.length < 5) cur += ch; draw(); }
  'QWERTYUIOPASDFGHJKLZXCVBNM'.split('').concat(['⌫', '⏎']).forEach(function (ch) { c.btn(ch, function () { key(ch); }, 'sq', kb); });
  c.on(window, 'keydown', function (e) { if (e.key === 'Enter') key('⏎'); else if (e.key === 'Backspace') key('⌫'); else if (/^[a-zA-Z]$/.test(e.key)) key(e.key.toUpperCase()); });
  c.st('Số ván thắng: ' + (c.bestVal() || 0)); draw();
});

game('guess', 'cờ', '❓', 'Đoán số', 'Máy nghĩ một số từ 1 đến 100. Đoán trúng với ít lần nhất.', function (c) {
  var n = 1 + R(100), tries = 0, done = false, row = c.el('div', 'row');
  var inp = c.el('input', 'inp', '', row); inp.type = 'number'; inp.min = 1; inp.max = 100; inp.placeholder = '1 – 100';
  var out = c.el('p', 'note', 'Hãy nhập một số.');
  function go() { if (done) return; var v = parseInt(inp.value, 10); if (!(v >= 1 && v <= 100)) { out.textContent = 'Nhập số từ 1 đến 100.'; return; } tries++; inp.value = ''; if (v === n) { done = true; out.textContent = '🎉 Đúng! Số ' + n + ' sau ' + tries + ' lần.'; c.st('Xong sau ' + tries + ' lần' + (c.best(tries) ? ' · Kỷ lục mới!' : '')); } else out.textContent = v < n ? '⬆️ Lớn hơn ' + v : '⬇️ Nhỏ hơn ' + v; c.st('Lần đoán: ' + tries); }
  c.btn('Đoán', go, 'pri', row); inp.onkeydown = function (e) { if (e.key === 'Enter') go(); };
  c.st('Kỷ lục: ' + (c.bestVal() === null ? '—' : c.bestVal() + ' lần'));
}, true);

game('rps', 'cờ', '✊', 'Kéo búa bao', 'Ai thắng trước 5 ván là người chiến thắng.', function (c) {
  var E = ['✊', '✋', '✌️'], me = 0, ai = 0, out = c.el('div', 'big', '—'), row = c.el('div', 'row');
  E.forEach(function (e, i) { c.btn(e, function () {
    if (me >= 5 || ai >= 5) return; var a = R(3); out.textContent = e + '  vs  ' + E[a];
    if (a === i) { } else if ((i + 1) % 3 === a) ai++; else me++;
    c.st('Bạn ' + me + ' - ' + ai + ' Máy'); if (me >= 5) { c.st('Bạn thắng chung cuộc! 🎉'); c.best((c.bestVal() || 0) + 1); } else if (ai >= 5) c.st('Máy thắng chung cuộc');
  }, 'huge', row); });
  c.st('Bạn 0 - 0 Máy · Thắng chung cuộc: ' + (c.bestVal() || 0));
});

game('nim', 'cờ', '🥢', 'Nhặt que (Nim)', '21 que, mỗi lượt nhặt 1–3 que. Ai nhặt que cuối cùng sẽ thắng.', function (c) {
  var n = 21, over = false, out = c.el('div', 'sticks'), row = c.el('div', 'row');
  function draw() { out.textContent = '🥢'.repeat(n) || '—'; c.st('Còn ' + n + ' que'); }
  [1, 2, 3].forEach(function (k) { c.btn('Nhặt ' + k, function () {
    if (over || k > n) return; n -= k; if (n === 0) { over = true; draw(); c.st('Bạn nhặt que cuối: thắng! 🎉'); c.best((c.bestVal() || 0) + 1); return; }
    var a = n % 4 || 1 + R(Math.min(3, n)); a = Math.min(a, n); n -= a; draw(); if (n === 0) { over = true; c.st('Máy nhặt que cuối: máy thắng'); }
  }, 'pri', row); });
  draw();
});

game('hanoi', 'cờ', '🗼', 'Tháp Hà Nội', 'Chuyển cả chồng đĩa sang cọc cuối, đĩa nhỏ luôn nằm trên đĩa lớn.', function (c) {
  var n = 4, pegs, sel = -1, moves = 0, done = false;
  var bar = c.el('div', 'row'); [3, 4, 5, 6].forEach(function (k) { c.btn(k + ' đĩa', function () { n = k; init(); }, '', bar); });
  var bd = c.el('div', 'hn');
  function init() { pegs = [[], [], []]; for (var i = n; i >= 1; i--) pegs[0].push(i); sel = -1; moves = 0; done = false; draw(); }
  function draw() {
    bd.innerHTML = ''; pegs.forEach(function (p, i) { var col = c.el('button', 'peg' + (sel === i ? ' sel' : ''), '', bd); col.onclick = function () {
      if (done) return; if (sel < 0) { if (p.length) { sel = i; draw(); } return; }
      var f = pegs[sel]; if (sel !== i) { var d = f[f.length - 1]; if (!p.length || p[p.length - 1] > d) { p.push(f.pop()); moves++; } } sel = -1; draw();
      if (pegs[2].length === n) { done = true; var ex = moves - (Math.pow(2, n) - 1); c.st('Xong ' + moves + ' bước (tối ưu ' + (Math.pow(2, n) - 1) + ') 🎉'); if (n === 4) c.best(moves); }
    }; for (var k = p.length - 1; k >= 0; k--) { var d = c.el('i', 'disk', '', col); d.style.width = (24 + p[k] * 13) + '%'; d.style.background = 'hsl(' + (p[k] * 47) + ',70%,55%)'; } });
    c.st('Bước: ' + moves + ' · ' + n + ' đĩa' + (n === 4 ? ' · Kỷ lục ' + (c.bestVal() === null ? '—' : c.bestVal()) : ''));
  }
  init();
}, true);

game('flood', 'cờ', '🌈', 'Tô màu loang', 'Đổi màu góc trên trái để loang ra, phủ cả bàn một màu trong 22 lượt.', function (c) {
  var N = 12, K = 6, COL = ['#e5484d', '#f5a524', '#46a758', '#3b82f6', '#8e4ec6', '#12a594'], b = [], moves = 0, done = false, MAX = 22;
  for (var i = 0; i < N * N; i++) b.push(R(K));
  var g = grid(c, N, 'fl'), cells = []; for (var i2 = 0; i2 < N * N; i2++) cells.push(c.el('div', 'cell fl', '', g));
  function draw() { cells.forEach(function (e, i) { e.style.background = COL[b[i]]; }); c.st('Lượt: ' + moves + '/' + MAX); }
  function fillc(k) { var old = b[0]; if (old === k) return; var st = [0], seen = {}; while (st.length) { var i = st.pop(); if (seen[i] || b[i] !== old) continue; seen[i] = 1; b[i] = k; var x = i % N, y = Math.floor(i / N); if (x > 0) st.push(i - 1); if (x < N - 1) st.push(i + 1); if (y > 0) st.push(i - N); if (y < N - 1) st.push(i + N); } }
  var p = c.el('div', 'row'); COL.forEach(function (col, k) { var bt = c.btn('', function () {
    if (done || b[0] === k) return; moves++; fillc(k); draw();
    if (b.every(function (v) { return v === b[0]; })) { done = true; c.st('Phủ kín sau ' + moves + ' lượt! 🎉' + (c.best(moves) ? ' Kỷ lục mới!' : '')); } else if (moves >= MAX) { done = true; c.st('Hết lượt rồi!'); }
  }, 'sq', p); bt.style.background = col; });
  draw();
}, true);

game('mastermind', 'cờ', '🔐', 'Giải mã màu', 'Đoán dãy 4 màu bí mật trong 10 lượt. Chấm đen: đúng màu đúng chỗ; chấm trắng: đúng màu sai chỗ.', function (c) {
  var COL = ['#e5484d', '#f5a524', '#46a758', '#3b82f6', '#8e4ec6', '#12a594'], sec = [R(6), R(6), R(6), R(6)], cur = [], hist = [], done = false;
  var hs = c.el('div', 'mmh'), cu = c.el('div', 'row mmc'), pal = c.el('div', 'row');
  function draw() {
    hs.innerHTML = hist.map(function (h) { return '<div class="mmr">' + h.g.map(function (k) { return '<i style="background:' + COL[k] + '"></i>'; }).join('') + '<span>' + '●'.repeat(h.b) + '<em>' + '●'.repeat(h.w) + '</em></span></div>'; }).join('');
    cu.innerHTML = ''; for (var i = 0; i < 4; i++) { var e = c.el('i', 'slot', '', cu); if (cur[i] !== undefined) e.style.background = COL[cur[i]]; }
    c.st('Lượt ' + (hist.length + 1) + '/10');
  }
  COL.forEach(function (col, k) { var b = c.btn('', function () { if (!done && cur.length < 4) { cur.push(k); draw(); } }, 'sq', pal); b.style.background = col; });
  c.btn('⌫', function () { cur.pop(); draw(); }, '', pal);
  c.btn('Gửi', function () {
    if (done || cur.length < 4) return; var bl = 0, wh = 0, s = sec.slice(), g = cur.slice();
    for (var i = 0; i < 4; i++) if (g[i] === s[i]) { bl++; s[i] = -1; g[i] = -2; }
    for (var j = 0; j < 4; j++) { var k = s.indexOf(g[j]); if (g[j] >= 0 && k >= 0) { wh++; s[k] = -1; } }
    hist.push({ g: cur, b: bl, w: wh }); cur = []; draw();
    if (bl === 4) { done = true; c.st('Giải mã xong sau ' + hist.length + ' lượt! 🎉' + (c.best(hist.length) ? ' Kỷ lục mới!' : '')); } else if (hist.length >= 10) { done = true; c.st('Hết lượt. Mã là: ' + sec.map(function (k) { return ['🟥', '🟧', '🟩', '🟦', '🟪', '🟦'][k]; }).join('')); }
  }, 'pri', pal);
  draw();
}, true);

function deck() { var d = []; ['♠', '♥', '♦', '♣'].forEach(function (s) { for (var r = 1; r <= 13; r++) d.push({ r: r, s: s }); }); return shuffle(d); }
function cname(c) { return ({ 1: 'A', 11: 'J', 12: 'Q', 13: 'K' }[c.r] || c.r) + c.s; }

game('highlow', 'cờ', '🂡', 'Cao hay thấp', 'Lá tiếp theo cao hơn hay thấp hơn? Đoán đúng liên tiếp để lập kỷ lục.', function (c) {
  var d = deck(), cur = d.pop(), streak = 0, over = false, out = c.el('div', 'big card', cname(cur)), row = c.el('div', 'row');
  function go(hi) { if (over) return; var n = d.pop(); if (!n) { d = deck(); n = d.pop(); } var ok = hi ? n.r >= cur.r : n.r <= cur.r; if (n.r === cur.r) ok = true; out.textContent = cname(cur) + ' → ' + cname(n); cur = n; if (ok) { streak++; c.best(streak); c.st('Chuỗi đúng: ' + streak + ' · Kỷ lục ' + c.bestVal()); } else { over = true; c.st('Sai! Chuỗi của bạn: ' + streak + ' · Kỷ lục ' + c.bestVal()); } }
  c.btn('⬆ Cao hơn', function () { go(true); }, 'pri', row); c.btn('⬇ Thấp hơn', function () { go(false); }, 'pri', row);
  c.st('Kỷ lục chuỗi: ' + (c.bestVal() || 0));
});

game('blackjack', 'cờ', '🃏', 'Xì dách (Blackjack)', 'Gần 21 điểm hơn nhà cái nhưng không quá 21.', function (c) {
  var d, me, dl, over;
  function val(h) { var s = 0, a = 0; h.forEach(function (x) { var v = x.r > 10 ? 10 : x.r === 1 ? 11 : x.r; if (x.r === 1) a++; s += v; }); while (s > 21 && a) { s -= 10; a--; } return s; }
  var tb = c.el('div', 'bj'), row = c.el('div', 'row');
  function draw(hide) { tb.innerHTML = '<p>Nhà cái: ' + dl.map(function (x, i) { return hide && i === 1 ? '🂠' : cname(x); }).join(' ') + (hide ? '' : ' = ' + val(dl)) + '</p><p>Bạn: ' + me.map(cname).join(' ') + ' = ' + val(me) + '</p>'; }
  function fin(msg, win) { over = true; draw(false); c.st(msg); if (win) c.best((c.bestVal() || 0) + 1); }
  function deal() { d = deck(); me = [d.pop(), d.pop()]; dl = [d.pop(), d.pop()]; over = false; draw(true); c.st('Thắng: ' + (c.bestVal() || 0)); if (val(me) === 21) fin('Xì dách! Bạn thắng 🎉', true); }
  c.btn('Rút bài', function () { if (over) return; me.push(d.pop()); draw(true); if (val(me) > 21) fin('Quá 21, bạn thua', false); }, 'pri', row);
  c.btn('Dừng', function () { if (over) return; while (val(dl) < 17) dl.push(d.pop()); var a = val(me), z = val(dl); if (z > 21 || a > z) fin('Bạn thắng! 🎉', true); else if (a === z) fin('Hoà', false); else fin('Nhà cái thắng', false); }, '', row);
  c.btn('Ván mới', deal, '', row); deal();
});

// ================= NHANH TAY / TRÍ NÃO =================
game('math', 'trí', '➕', 'Tính nhẩm nhanh', 'Trả lời đúng nhiều phép tính nhất trong 30 giây.', function (c) {
  var sc = 0, left = 30, run = false, q = c.el('div', 'big', '—'), inp = c.el('input', 'inp'), ans = 0; inp.type = 'number'; inp.inputMode = 'numeric';
  function nq() { var a = 2 + R(12), b = 2 + R(12), o = pick(['+', '-', '×']); if (o === '+') ans = a + b; else if (o === '-') { if (b > a) { var t = a; a = b; b = t; } ans = a - b; } else { a = 2 + R(9); b = 2 + R(9); ans = a * b; } q.textContent = a + ' ' + o + ' ' + b + ' = ?'; inp.value = ''; inp.focus(); }
  function chk() { if (!run) return; if (parseInt(inp.value, 10) === ans) { sc++; nq(); c.st('Điểm ' + sc + ' · ' + left + 's'); } }
  inp.oninput = chk;
  c.btn('Bắt đầu', function () { if (run) return; run = true; sc = 0; left = 30; nq(); var id = c.every(function () { left--; c.st('Điểm ' + sc + ' · ' + left + 's'); if (left <= 0) { clearInterval(id); run = false; q.textContent = 'Hết giờ!'; c.st('Bạn đúng ' + sc + ' phép' + (c.best(sc) ? ' · Kỷ lục mới!' : '')); } }, 1000); c.st('Điểm 0 · 30s'); }, 'pri');
  c.st('Kỷ lục: ' + (c.bestVal() || 0));
});

game('typing', 'trí', '⌨️', 'Gõ chữ nhanh', 'Gõ lại đúng câu hiển thị, đo tốc độ chữ trên phút.', function (c) {
  var S = ['the quick brown fox jumps over the lazy dog', 'practice makes perfect every single day', 'a journey of a thousand miles begins with one step', 'keep calm and write some clean code', 'sunrise paints the mountain in gold and pink'];
  var s = pick(S), t0 = 0, done = false, tg = c.el('p', 'target', s), inp = c.el('input', 'inp'); inp.placeholder = 'Gõ vào đây…'; inp.autocomplete = 'off'; inp.autocapitalize = 'off'; inp.spellcheck = false;
  inp.oninput = function () { if (!t0) t0 = Date.now(); var v = inp.value; tg.innerHTML = s.split('').map(function (ch, i) { return '<span class="' + (i >= v.length ? '' : v[i] === ch ? 'ok' : 'no') + '">' + esc(ch) + '</span>'; }).join('');
    if (!done && v === s) { done = true; var m = (Date.now() - t0) / 60000, w = Math.round(s.split(' ').length / m); c.st(w + ' từ/phút 🎉' + (c.best(w) ? ' Kỷ lục mới!' : '')); } };
  c.btn('Câu khác', function () { c.dispose && 0; s = pick(S); tg.textContent = s; inp.value = ''; t0 = 0; done = false; c.st('Gõ để bắt đầu'); });
  c.st('Kỷ lục: ' + (c.bestVal() || 0) + ' từ/phút');
});

game('oddcolor', 'trí', '🎨', 'Tìm ô khác màu', 'Chọn ô có màu hơi khác. Càng lên cao càng khó.', function (c) {
  var lv = 0, left = 30, run = false, g, N;
  var host = c.el('div', 'oc');
  function nxt() { N = Math.min(8, 2 + Math.floor(lv / 3)); var h = R(360), diff = Math.max(4, 22 - lv), odd = R(N * N); host.innerHTML = ''; var gr = grid(c, N, 'ocg'); host.appendChild(gr); for (var i = 0; i < N * N; i++) (function (i) { var e = c.el('button', 'cell oc', '', gr); e.style.background = 'hsl(' + h + ',65%,' + (i === odd ? 55 - diff : 55) + '%)'; e.onclick = function () { if (!run) return; if (i === odd) { lv++; nxt(); c.st('Cấp ' + lv + ' · ' + left + 's'); } else { left = Math.max(0, left - 2); } }; })(i); }
  c.btn('Bắt đầu', function () { if (run) return; run = true; lv = 0; left = 30; nxt(); var id = c.every(function () { left--; c.st('Cấp ' + lv + ' · ' + left + 's'); if (left <= 0) { clearInterval(id); run = false; c.st('Bạn đạt cấp ' + lv + (c.best(lv) ? ' · Kỷ lục mới!' : '')); } }, 1000); }, 'pri');
  c.st('Kỷ lục: cấp ' + (c.bestVal() || 0));
});

game('stroop', 'trí', '🌈', 'Đọc màu (Stroop)', 'Chọn MÀU CỦA CHỮ, không phải nội dung chữ. Khó hơn bạn tưởng!', function (c) {
  var N = [['ĐỎ', '#e5484d'], ['XANH', '#3b82f6'], ['LỤC', '#46a758'], ['VÀNG', '#f5a524']], sc = 0, left = 25, run = false, cur;
  var w = c.el('div', 'big', '—'), row = c.el('div', 'row');
  function nq() { var a = pick(N), b = pick(N); cur = b; w.textContent = a[0]; w.style.color = b[1]; }
  N.forEach(function (n) { var b = c.btn(n[0], function () { if (!run) return; if (n === cur) sc++; else sc = Math.max(0, sc - 1); nq(); c.st('Điểm ' + sc + ' · ' + left + 's'); }, '', row); b.style.borderColor = n[1]; });
  c.btn('Bắt đầu', function () { if (run) return; run = true; sc = 0; left = 25; nq(); var id = c.every(function () { left--; c.st('Điểm ' + sc + ' · ' + left + 's'); if (left <= 0) { clearInterval(id); run = false; w.textContent = 'Hết giờ'; w.style.color = ''; c.st('Điểm ' + sc + (c.best(sc) ? ' · Kỷ lục mới!' : '')); } }, 1000); }, 'pri');
  c.st('Kỷ lục: ' + (c.bestVal() || 0));
});

game('nummem', 'trí', '🧠', 'Nhớ dãy số', 'Nhìn dãy số rồi nhập lại. Mỗi vòng dài thêm một chữ số.', function (c) {
  var n = 3, cur = '', out = c.el('div', 'big', '—'), inp = c.el('input', 'inp'), ok = false; inp.inputMode = 'numeric'; inp.disabled = true;
  function show() { cur = ''; for (var i = 0; i < n; i++) cur += R(10); out.textContent = cur; inp.value = ''; inp.disabled = true; ok = false; c.st('Ghi nhớ… (' + n + ' số)'); c.after(function () { out.textContent = '???'; inp.disabled = false; inp.focus(); ok = true; c.st('Nhập lại dãy số'); }, 900 + n * 450); }
  function go() { if (!ok) return; ok = false; if (inp.value.trim() === cur) { n++; c.best(n - 1); c.st('Đúng! Lên ' + n + ' số'); c.after(show, 700); } else { out.textContent = 'Đáp án: ' + cur; c.st('Sai rồi. Bạn nhớ được ' + (n - 1) + ' số' + (c.best(n - 1) ? ' · Kỷ lục mới!' : '')); n = 3; } }
  inp.onkeydown = function (e) { if (e.key === 'Enter') go(); };
  c.btn('Bắt đầu / Chơi lại', function () { n = 3; show(); }, 'pri'); c.btn('Gửi', go);
  c.st('Kỷ lục: ' + (c.bestVal() || 0) + ' số');
});

game('reaction', 'trí', '⚡', 'Thử phản xạ', 'Khi màn hình chuyển xanh, bấm càng nhanh càng tốt.', function (c) {
  var pad = c.el('button', 'rx wait', 'Bấm để bắt đầu'), st = 0, t0 = 0, tm;
  pad.onclick = function () {
    if (st === 0 || st === 3) { st = 1; pad.className = 'rx red'; pad.textContent = 'Chờ màu xanh…'; tm = c.after(function () { st = 2; t0 = performance.now(); pad.className = 'rx go'; pad.textContent = 'BẤM!'; }, 1200 + R(2800)); }
    else if (st === 1) { clearTimeout(tm); st = 3; pad.className = 'rx wait'; pad.textContent = 'Quá sớm! Bấm để thử lại'; }
    else if (st === 2) { var ms = Math.round(performance.now() - t0); st = 3; pad.className = 'rx wait'; pad.textContent = ms + ' ms — bấm để thử lại'; c.st(ms + ' ms' + (c.best(ms) ? ' · Kỷ lục mới!' : '')); }
  };
  c.st('Kỷ lục: ' + (c.bestVal() === null ? '—' : c.bestVal() + ' ms'));
}, true);

game('cookie', 'trí', '🍪', 'Bánh quy bất tận', 'Bấm bánh để kiếm điểm, mua nâng cấp để tự động hoá.', function (c) {
  var n = 0, per = 1, auto = 0, cps = 0, KEY = 'bc_cookie';
  try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { n = s.n; per = s.per; auto = s.auto; } } catch (e) {}
  var big = c.el('button', 'cookie', '🍪'), info = c.el('div', 'note'), shop = c.el('div', 'row');
  var U = [{ n: 'Ngón tay +1', p: function () { return 15 * (per); }, f: function () { per++; } }, { n: 'Lò nướng +1/s', p: function () { return 50 * (auto + 1); }, f: function () { auto++; } }];
  var bs = U.map(function (u) { return c.btn('', function () { var p = u.p(); if (n >= p) { n -= p; u.f(); draw(); } }, '', shop); });
  function draw() { info.textContent = 'Bánh: ' + Math.floor(n) + ' · +' + per + '/bấm · +' + auto + '/giây'; U.forEach(function (u, i) { bs[i].textContent = u.n + ' (' + u.p() + ')'; }); c.best(Math.floor(n)); try { localStorage.setItem(KEY, JSON.stringify({ n: n, per: per, auto: auto })); } catch (e) {} c.st('Điểm cao: ' + (c.bestVal() || 0)); }
  big.onclick = function () { n += per; draw(); big.classList.add('pop'); setTimeout(function () { big.classList.remove('pop'); }, 80); };
  c.every(function () { if (auto) { n += auto; draw(); } }, 1000); draw();
});

game('whack', 'trí', '🔨', 'Đập chuột chũi', 'Đập chuột nhô lên trong 30 giây.', function (c) {
  var sc = 0, left = 30, run = false, g = grid(c, 3, 'wh'), cells = [], up = -1;
  for (var i = 0; i < 9; i++) (function (i) { var e = c.el('button', 'cell wh', '', g); cells.push(e); e.onclick = function () { if (run && up === i) { sc++; up = -1; e.textContent = '💥'; c.st('Điểm ' + sc + ' · ' + left + 's'); } }; })(i);
  c.btn('Bắt đầu', function () { if (run) return; run = true; sc = 0; left = 30; var t = c.every(function () { left--; c.st('Điểm ' + sc + ' · ' + left + 's'); if (left <= 0) { clearInterval(t); clearInterval(m); run = false; cells.forEach(function (e) { e.textContent = ''; }); c.st('Điểm ' + sc + (c.best(sc) ? ' · Kỷ lục mới!' : '')); } }, 1000);
    var m = c.every(function () { cells.forEach(function (e) { e.textContent = ''; }); up = R(9); cells[up].textContent = '🐹'; }, 700); }, 'pri');
  c.st('Kỷ lục: ' + (c.bestVal() || 0));
});

game('aim', 'trí', '🎯', 'Luyện ngắm bắn', 'Bấm vào 20 mục tiêu xuất hiện ngẫu nhiên càng nhanh càng tốt.', function (c) {
  var area = c.el('div', 'aim'), n = 0, t0 = 0, tg = null;
  function spawn() { if (tg) tg.remove(); tg = c.el('button', 'tgt', '', area); var s = 36 + R(24); tg.style.width = tg.style.height = s + 'px'; tg.style.left = R(area.clientWidth - s) + 'px'; tg.style.top = R(area.clientHeight - s) + 'px'; tg.onclick = function () { n++; if (n >= 20) { tg.remove(); var t = Math.round((Date.now() - t0) / 100) / 10; c.st('Hoàn thành ' + t + ' giây! 🎉' + (c.best(t) ? ' Kỷ lục mới!' : '')); } else { c.st(n + '/20'); spawn(); } }; }
  c.btn('Bắt đầu', function () { n = 0; t0 = Date.now(); spawn(); c.st('0/20'); }, 'pri');
  c.st('Kỷ lục: ' + (c.bestVal() === null ? '—' : c.bestVal() + ' giây'));
}, true);

game('balloon', 'trí', '🎈', 'Chọc bóng bay', 'Chọc bóng bay bay lên, để lọt 5 quả là thua.', function (c) {
  var a = c.canvas(360, 480), g = a.g, bs = [], sc = 0, miss = 0, over = false, tt = 0;
  c.on(a.cv, 'pointerdown', function (e) { if (over) return; var r = a.cv.getBoundingClientRect(), x = (e.clientX - r.left) * 360 / r.width, y = (e.clientY - r.top) * 480 / r.height; for (var i = bs.length - 1; i >= 0; i--) { var b = bs[i]; if (Math.hypot(b.x - x, b.y - y) < b.r + 6) { bs.splice(i, 1); sc++; break; } } });
  c.frame(function (dt) { if (over) return; tt += dt; if (tt > Math.max(0.35, 1 - sc * 0.02)) { tt = 0; bs.push({ x: 30 + R(300), y: 500, r: 20 + R(12), v: 60 + R(60) + sc * 2, h: R(360) }); }
    g.clearRect(0, 0, 360, 480); bs.forEach(function (b) { b.y -= b.v * dt; g.fillStyle = 'hsl(' + b.h + ',75%,60%)'; g.beginPath(); g.ellipse(b.x, b.y, b.r, b.r * 1.2, 0, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.moveTo(b.x, b.y + b.r * 1.2); g.lineTo(b.x, b.y + b.r * 2.2); g.stroke(); });
    bs = bs.filter(function (b) { if (b.y < -40) { miss++; return false; } return true; });
    g.fillStyle = '#888'; g.font = '16px sans-serif'; g.fillText('Điểm ' + sc + '   Lọt ' + miss + '/5', 10, 22);
    if (miss >= 5) { over = true; c.st('Thua! Bạn chọc ' + sc + ' quả' + (c.best(sc) ? ' · Kỷ lục mới!' : '')); } });
  c.st('Kỷ lục: ' + (c.bestVal() || 0));
});

game('compare', 'trí', '⚖️', 'So sánh số', 'Chọn nhanh biểu thức nào lớn hơn trong 30 giây.', function (c) {
  var sc = 0, left = 30, run = false, a, b, row = c.el('div', 'row big2');
  var A = c.btn('', function () { pickv(a > b); }, 'huge', row), B = c.btn('', function () { pickv(b > a); }, 'huge', row);
  function ex() { var x = 2 + R(9), y = 2 + R(9), z = R(20); return [x + ' × ' + y + ' + ' + z, x * y + z]; }
  function nq() { var p, q; do { p = ex(); q = ex(); } while (p[1] === q[1]); a = p[1]; b = q[1]; A.textContent = p[0]; B.textContent = q[0]; }
  function pickv(ok) { if (!run) return; if (ok) sc++; else sc = Math.max(0, sc - 1); nq(); c.st('Điểm ' + sc + ' · ' + left + 's'); }
  c.btn('Bắt đầu', function () { if (run) return; run = true; sc = 0; left = 30; nq(); var id = c.every(function () { left--; c.st('Điểm ' + sc + ' · ' + left + 's'); if (left <= 0) { clearInterval(id); run = false; c.st('Điểm ' + sc + (c.best(sc) ? ' · Kỷ lục mới!' : '')); } }, 1000); }, 'pri');
  c.st('Kỷ lục: ' + (c.bestVal() || 0));
});

game('tug', 'trí', '🪢', 'Kéo co', 'Bấm liên tục để kéo dây về phía bạn, máy cũng kéo ngược lại!', function (c) {
  var pos = 50, run = false, bar = c.el('div', 'tug'), mk = c.el('i', 'mk', '', bar), diff = 0.9 + Math.random() * 0.6;
  function draw() { mk.style.left = pos + '%'; }
  c.btn('KÉO!', function () { if (run) { pos -= 2.2; draw(); } }, 'huge pri');
  c.btn('Bắt đầu', function () { pos = 50; run = true; draw(); var t0 = Date.now(), id = c.every(function () { pos += diff; draw(); if (pos <= 0 || pos >= 100) { clearInterval(id); run = false; if (pos <= 0) { c.st('Bạn thắng! 🎉'); c.best((c.bestVal() || 0) + 1); } else c.st('Máy thắng'); } }, 60); }, '');
  draw(); c.st('Thắng: ' + (c.bestVal() || 0));
});

// ================= ARCADE (canvas) =================
game('snake', 'arcade', '🐍', 'Rắn săn mồi', 'Ăn táo để dài ra, đừng đâm vào tường hay chính mình. Phím mũi tên hoặc vuốt.', function (c) {
  var N = 18, S = 20, a = c.canvas(N * S, N * S), g = a.g, sn, dir, nd, ap, sc, over, acc;
  function init() { sn = [[9, 9], [8, 9], [7, 9]]; dir = 'R'; nd = 'R'; sc = 0; over = false; acc = 0; ap = rap(); c.st('Điểm 0'); }
  function rap() { var p; do { p = [R(N), R(N)]; } while (sn.some(function (s) { return s[0] === p[0] && s[1] === p[1]; })); return p; }
  var op = { U: 'D', D: 'U', L: 'R', R: 'L' };
  function turn(d) { if (d === 'A') { if (over) init(); return; } if (d !== op[dir]) nd = d; }
  c.keys(turn); c.swipe(a.cv, turn); c.pad(turn);
  c.frame(function (dt) {
    acc += dt; var sp = Math.max(0.06, 0.15 - sc * 0.003);
    while (acc > sp && !over) { acc -= sp; dir = nd; var h = sn[0], d = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] }[dir], n = [h[0] + d[0], h[1] + d[1]];
      if (n[0] < 0 || n[1] < 0 || n[0] >= N || n[1] >= N || sn.some(function (s) { return s[0] === n[0] && s[1] === n[1]; })) { over = true; c.st('Thua! Điểm ' + sc + (c.best(sc) ? ' · Kỷ lục mới! ' : ' ') + '(bấm Space để chơi lại)'); break; }
      sn.unshift(n); if (n[0] === ap[0] && n[1] === ap[1]) { sc++; ap = rap(); c.st('Điểm ' + sc); } else sn.pop(); }
    g.fillStyle = '#0d1117'; g.fillRect(0, 0, N * S, N * S); g.fillStyle = '#e5484d'; g.fillRect(ap[0] * S + 2, ap[1] * S + 2, S - 4, S - 4);
    sn.forEach(function (s, i) { g.fillStyle = i ? '#46a758' : '#7ee787'; g.fillRect(s[0] * S + 1, s[1] * S + 1, S - 2, S - 2); });
  });
  c.btn('Chơi lại', init); init();
});

game('pong', 'arcade', '🏓', 'Bóng bàn Pong', 'Di chuột hoặc ngón tay để đỡ bóng. Thắng khi ghi 7 điểm.', function (c) {
  var W = 360, H = 480, a = c.canvas(W, H), g = a.g, py = 160, ay = 160, bx, by, vx, vy, ms = 0, as = 0, over = false;
  function serve(d) { bx = W / 2; by = H / 2; vx = 200 * d; vy = (R(2) ? 1 : -1) * (80 + R(100)); }
  serve(1); var P = 70;
  function mv(e) { var r = a.cv.getBoundingClientRect(), x = ((e.touches ? e.touches[0].clientX : e.clientX) - r.left) * W / r.width; py = clamp(x - P / 2, 0, W - P); }
  c.on(a.cv, 'pointermove', mv); c.on(a.cv, 'touchmove', function (e) { e.preventDefault(); mv(e); }, { passive: false });
  c.keys(function (d) { if (d === 'L') py = clamp(py - 28, 0, W - P); if (d === 'R') py = clamp(py + 28, 0, W - P); });
  c.frame(function (dt) {
    if (over) return; bx += vx * dt; by += vy * dt; if (bx < 6 || bx > W - 6) vx = -vx;
    ay += clamp(bx - P / 2 - ay, -170 * dt, 170 * dt) ; ay = clamp(ay, 0, W - P);
    if (by > H - 24 && by < H - 10 && bx > py && bx < py + P && vy > 0) { vy = -vy * 1.06; vx += (bx - (py + P / 2)) * 4; }
    if (by < 24 && by > 10 && bx > ay && bx < ay + P && vy < 0) { vy = -vy * 1.04; }
    if (by > H) { as++; serve(1); } if (by < 0) { ms++; serve(-1); }
    g.fillStyle = '#0d1117'; g.fillRect(0, 0, W, H); g.fillStyle = '#e6edf3'; g.fillRect(py, H - 18, P, 8); g.fillRect(ay, 10, P, 8); g.beginPath(); g.arc(bx, by, 6, 0, 6.3); g.fill(); g.font = '18px sans-serif'; g.fillText(as + ' - ' + ms, 12, H / 2);
    c.st('Bạn ' + ms + ' - ' + as + ' Máy');
    if (ms >= 7 || as >= 7) { over = true; c.st(ms >= 7 ? 'Bạn thắng! 🎉' : 'Máy thắng'); if (ms >= 7) c.best((c.bestVal() || 0) + 1); }
  });
  c.st('Thắng: ' + (c.bestVal() || 0));
});

game('breakout', 'arcade', '🧱', 'Phá gạch', 'Điều khiển thanh đỡ bóng để phá hết gạch.', function (c) {
  var W = 360, H = 480, a = c.canvas(W, H), g = a.g, px = 150, P = 70, bx, by, vx, vy, bricks, lives, sc, over, on;
  function init() { bricks = []; for (var r = 0; r < 6; r++) for (var i = 0; i < 8; i++) bricks.push({ x: 8 + i * 43, y: 40 + r * 20, a: 1, h: r * 55 }); lives = 3; sc = 0; over = false; rb(); }
  function rb() { bx = px + P / 2; by = H - 40; vx = (R(2) ? 1 : -1) * 140; vy = -230; on = false; }
  function mv(e) { var r = a.cv.getBoundingClientRect(), x = ((e.touches ? e.touches[0].clientX : e.clientX) - r.left) * W / r.width; px = clamp(x - P / 2, 0, W - P); on = true; }
  c.on(a.cv, 'pointermove', mv); c.on(a.cv, 'touchmove', function (e) { e.preventDefault(); mv(e); }, { passive: false }); c.on(a.cv, 'pointerdown', function () { on = true; });
  c.keys(function (d) { if (d === 'L') px = clamp(px - 30, 0, W - P); if (d === 'R') px = clamp(px + 30, 0, W - P); on = true; });
  c.frame(function (dt) {
    if (over) return; if (on) { bx += vx * dt; by += vy * dt; } else bx = px + P / 2;
    if (bx < 5 || bx > W - 5) vx = -vx; if (by < 5) vy = Math.abs(vy);
    if (by > H - 24 && by < H - 10 && bx > px - 4 && bx < px + P + 4 && vy > 0) { vy = -Math.abs(vy); vx += (bx - (px + P / 2)) * 4; }
    bricks.forEach(function (b) { if (b.a && bx > b.x && bx < b.x + 40 && by > b.y && by < b.y + 16) { b.a = 0; vy = -vy; sc += 10; } });
    if (by > H) { lives--; if (lives <= 0) { over = true; c.st('Hết mạng! Điểm ' + sc + (c.best(sc) ? ' · Kỷ lục mới!' : '')); } else rb(); }
    if (bricks.every(function (b) { return !b.a; })) { over = true; sc += 100; c.st('Phá hết gạch! 🎉 Điểm ' + sc + (c.best(sc) ? ' · Kỷ lục mới!' : '')); }
    g.fillStyle = '#0d1117'; g.fillRect(0, 0, W, H); bricks.forEach(function (b) { if (b.a) { g.fillStyle = 'hsl(' + b.h + ',70%,55%)'; g.fillRect(b.x, b.y, 40, 16); } }); g.fillStyle = '#e6edf3'; g.fillRect(px, H - 18, P, 8); g.beginPath(); g.arc(bx, by, 5, 0, 6.3); g.fill();
    if (!over) c.st('Điểm ' + sc + ' · ' + '❤'.repeat(lives) + (on ? '' : ' · Di chuyển để bắt đầu'));
  });
  c.btn('Chơi lại', init); init();
});

game('flappy', 'arcade', '🐤', 'Chim vỗ cánh', 'Bấm hoặc Space để vỗ cánh, bay qua các khe ống.', function (c) {
  var W = 320, H = 480, a = c.canvas(W, H), g = a.g, y, v, ps, sc, over, t;
  function init() { y = 220; v = 0; ps = []; sc = 0; over = false; t = 0; c.st('Điểm 0'); }
  function flap() { if (over) { init(); return; } v = -280; }
  c.on(a.cv, 'pointerdown', flap); c.keys(function (d) { if (d === 'A' || d === 'U') flap(); });
  c.frame(function (dt) {
    if (over) return; v += 900 * dt; y += v * dt; t += dt; if (t > 1.5) { t = 0; ps.push({ x: W, gy: 110 + R(220), p: 0 }); }
    ps.forEach(function (p) { p.x -= 130 * dt; if (!p.p && p.x < 60) { p.p = 1; sc++; c.st('Điểm ' + sc); } if (p.x < 78 && p.x > 20 && (y < p.gy - 55 || y > p.gy + 55)) over = true; }); ps = ps.filter(function (p) { return p.x > -50; });
    if (y > H - 10 || y < 0) over = true; if (over) c.st('Thua! Điểm ' + sc + (c.best(sc) ? ' · Kỷ lục mới!' : '') + ' (chạm để chơi lại)');
    g.fillStyle = '#71c5cf'; g.fillRect(0, 0, W, H); g.fillStyle = '#5aa02c'; ps.forEach(function (p) { g.fillRect(p.x, 0, 50, p.gy - 55); g.fillRect(p.x, p.gy + 55, 50, H); }); g.font = '26px sans-serif'; g.fillText('🐤', 40, y + 10);
  });
  init();
});

game('dino', 'arcade', '🦖', 'Khủng long chạy', 'Nhảy qua xương rồng. Chạm hoặc Space để nhảy.', function (c) {
  var W = 480, H = 200, a = c.canvas(W, H), g = a.g, y, v, ob, sc, over, t, sp;
  function init() { y = 0; v = 0; ob = []; sc = 0; over = false; t = 0; sp = 220; }
  function jump() { if (over) { init(); return; } if (y === 0) v = 430; }
  c.on(a.cv, 'pointerdown', jump); c.keys(function (d) { if (d === 'A' || d === 'U') jump(); });
  c.frame(function (dt) {
    if (over) return; sc += dt * 10; sp += dt * 6; if (y > 0 || v > 0) { v -= 1200 * dt; y += v * dt; if (y <= 0) { y = 0; v = 0; } }
    t -= dt; if (t <= 0) { ob.push({ x: W, w: 14 + R(12), h: 24 + R(24) }); t = 0.8 + Math.random() * 1.1 + 150 / sp; }
    ob.forEach(function (o) { o.x -= sp * dt; if (o.x < 70 && o.x + o.w > 40 && y < o.h - 4) over = true; }); ob = ob.filter(function (o) { return o.x > -40; });
    c.st('Điểm ' + Math.floor(sc));
    if (over) c.st('Thua! Điểm ' + Math.floor(sc) + (c.best(Math.floor(sc)) ? ' · Kỷ lục mới!' : '') + ' (chạm để chơi lại)');
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, W, H); g.fillStyle = '#555'; g.fillRect(0, H - 30, W, 2); g.font = '30px sans-serif'; g.fillText('🦖', 36, H - 30 - y + 2); g.fillStyle = '#2d7a2d'; ob.forEach(function (o) { g.fillRect(o.x, H - 30 - o.h, o.w, o.h); });
  });
  init();
});

game('shooter', 'arcade', '🚀', 'Bắn phi thuyền', 'Di chuyển và tự động bắn rơi các thiên thạch. Đừng để chúng chạm bạn.', function (c) {
  var W = 360, H = 480, a = c.canvas(W, H), g = a.g, x = 180, bl, en, sc, over, t, ft, lives;
  function init() { bl = []; en = []; sc = 0; over = false; t = 0; ft = 0; lives = 3; }
  function mv(e) { var r = a.cv.getBoundingClientRect(); x = clamp(((e.touches ? e.touches[0].clientX : e.clientX) - r.left) * W / r.width, 16, W - 16); }
  c.on(a.cv, 'pointermove', mv); c.on(a.cv, 'touchmove', function (e) { e.preventDefault(); mv(e); }, { passive: false });
  c.keys(function (d) { if (d === 'L') x = clamp(x - 24, 16, W - 16); if (d === 'R') x = clamp(x + 24, 16, W - 16); if (d === 'A' && over) init(); });
  c.frame(function (dt) {
    if (over) return; ft -= dt; if (ft <= 0) { bl.push({ x: x, y: H - 50 }); ft = 0.22; } t -= dt; if (t <= 0) { en.push({ x: 20 + R(W - 40), y: -20, r: 12 + R(12), v: 70 + R(60) + sc }); t = Math.max(0.3, 0.9 - sc * 0.01); }
    bl.forEach(function (b) { b.y -= 420 * dt; }); en.forEach(function (e) { e.y += e.v * dt; });
    bl = bl.filter(function (b) { var hit = false; en.forEach(function (e) { if (!e.d && Math.abs(b.x - e.x) < e.r + 3 && Math.abs(b.y - e.y) < e.r + 5) { e.d = 1; hit = true; sc++; } }); return !hit && b.y > -10; });
    en = en.filter(function (e) { if (e.d) return false; if (e.y > H + 10) { lives--; return false; } if (Math.hypot(e.x - x, e.y - (H - 36)) < e.r + 12) { lives--; return false; } return true; });
    if (lives <= 0) { over = true; c.st('Thua! Điểm ' + sc + (c.best(sc) ? ' · Kỷ lục mới!' : '') + ' (Space để chơi lại)'); } else c.st('Điểm ' + sc + ' · ' + '❤'.repeat(lives));
    g.fillStyle = '#05070f'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffd166'; bl.forEach(function (b) { g.fillRect(b.x - 1.5, b.y, 3, 10); }); g.font = '28px sans-serif'; g.fillText('🚀', x - 14, H - 24); en.forEach(function (e) { g.font = (e.r * 2) + 'px sans-serif'; g.fillText('☄️', e.x - e.r, e.y + e.r * 0.7); });
  });
  c.btn('Chơi lại', init); init();
});

game('tetris', 'arcade', '🟦', 'Xếp gạch Tetris', 'Xoay và xếp khối để lấp đầy hàng ngang. Mũi tên trái phải, lên để xoay.', function (c) {
  var W = 10, H = 20, S = 22, a = c.canvas(W * S, H * S), g = a.g, b, cur, sc, over, acc, lines;
  var SH = [[[1, 1, 1, 1]], [[1, 1], [1, 1]], [[0, 1, 0], [1, 1, 1]], [[1, 0, 0], [1, 1, 1]], [[0, 0, 1], [1, 1, 1]], [[0, 1, 1], [1, 1, 0]], [[1, 1, 0], [0, 1, 1]]], COL = ['#12a594', '#f5a524', '#8e4ec6', '#3b82f6', '#e8590c', '#46a758', '#e5484d'];
  function spawn() { var i = R(7); cur = { m: SH[i], c: COL[i], x: 3, y: 0 }; if (hit(cur.m, cur.x, cur.y)) { over = true; c.st('Thua! Điểm ' + sc + (c.best(sc) ? ' · Kỷ lục mới!' : '') + ' (Space chơi lại)'); } }
  function hit(m, x, y) { for (var r = 0; r < m.length; r++) for (var q = 0; q < m[r].length; q++) if (m[r][q]) { var xx = x + q, yy = y + r; if (xx < 0 || xx >= W || yy >= H || (yy >= 0 && b[yy][xx])) return true; } return false; }
  function init() { b = []; for (var i = 0; i < H; i++) b.push(Array(W).fill(0)); sc = 0; lines = 0; over = false; acc = 0; spawn(); }
  function rot(m) { var o = []; for (var q = 0; q < m[0].length; q++) { o.push([]); for (var r = m.length - 1; r >= 0; r--) o[q].push(m[r][q]); } return o; }
  function lock() { cur.m.forEach(function (row, r) { row.forEach(function (v, q) { if (v && cur.y + r >= 0) b[cur.y + r][cur.x + q] = cur.c; }); }); var n = 0; for (var r = H - 1; r >= 0; r--) if (b[r].every(Boolean)) { b.splice(r, 1); b.unshift(Array(W).fill(0)); n++; r++; } if (n) { sc += [0, 100, 300, 500, 800][n]; lines += n; } spawn(); }
  function act(d) {
    if (over) { if (d === 'A') init(); return; }
    if (d === 'L' && !hit(cur.m, cur.x - 1, cur.y)) cur.x--; else if (d === 'R' && !hit(cur.m, cur.x + 1, cur.y)) cur.x++; else if (d === 'D') { if (!hit(cur.m, cur.x, cur.y + 1)) cur.y++; else lock(); }
    else if (d === 'U') { var r = rot(cur.m); if (!hit(r, cur.x, cur.y)) cur.m = r; } else if (d === 'A') { while (!hit(cur.m, cur.x, cur.y + 1)) cur.y++; lock(); }
  }
  c.keys(act); c.pad(act, ['⤓', function () { act('A'); }]);
  c.frame(function (dt) {
    if (!over) { acc += dt; if (acc > Math.max(0.1, 0.6 - lines * 0.015)) { acc = 0; act('D'); } }
    g.fillStyle = '#0d1117'; g.fillRect(0, 0, W * S, H * S); b.forEach(function (row, r) { row.forEach(function (v, q) { if (v) { g.fillStyle = v; g.fillRect(q * S + 1, r * S + 1, S - 2, S - 2); } }); });
    if (!over) { g.fillStyle = cur.c; cur.m.forEach(function (row, r) { row.forEach(function (v, q) { if (v) g.fillRect((cur.x + q) * S + 1, (cur.y + r) * S + 1, S - 2, S - 2); }); }); c.st('Điểm ' + sc + ' · Hàng ' + lines); }
  });
  init();
});

game('catch', 'arcade', '🧺', 'Hứng trái cây', 'Di chuyển giỏ để hứng trái cây rơi, tránh quả bom.', function (c) {
  var W = 360, H = 480, a = c.canvas(W, H), g = a.g, x = 180, it, sc, over, t, lives;
  function init() { it = []; sc = 0; over = false; t = 0; lives = 3; }
  function mv(e) { var r = a.cv.getBoundingClientRect(); x = clamp(((e.touches ? e.touches[0].clientX : e.clientX) - r.left) * W / r.width, 30, W - 30); }
  c.on(a.cv, 'pointermove', mv); c.on(a.cv, 'touchmove', function (e) { e.preventDefault(); mv(e); }, { passive: false });
  c.keys(function (d) { if (d === 'L') x = clamp(x - 26, 30, W - 30); if (d === 'R') x = clamp(x + 26, 30, W - 30); if (d === 'A' && over) init(); });
  c.frame(function (dt) {
    if (over) return; t -= dt; if (t <= 0) { it.push({ x: 20 + R(W - 40), y: -20, e: Math.random() < 0.2 ? '💣' : pick(['🍎', '🍊', '🍌', '🍇', '🍓']), v: 110 + R(80) + sc * 2 }); t = Math.max(0.3, 0.8 - sc * 0.01); }
    it.forEach(function (i) { i.y += i.v * dt; });
    it = it.filter(function (i) { if (i.y > H - 50 && Math.abs(i.x - x) < 38) { if (i.e === '💣') lives--; else sc++; return false; } if (i.y > H) { if (i.e !== '💣') lives--; return false; } return true; });
    if (lives <= 0) { over = true; c.st('Thua! Điểm ' + sc + (c.best(sc) ? ' · Kỷ lục mới!' : '') + ' (Space chơi lại)'); } else c.st('Điểm ' + sc + ' · ' + '❤'.repeat(lives));
    g.fillStyle = '#e8f4ff'; g.fillRect(0, 0, W, H); g.font = '26px sans-serif'; it.forEach(function (i) { g.fillText(i.e, i.x - 13, i.y); }); g.font = '40px sans-serif'; g.fillText('🧺', x - 20, H - 10);
  });
  c.btn('Chơi lại', init); init();
});

game('stack', 'arcade', '🏗️', 'Xếp tháp', 'Bấm để thả khối đang trượt sao cho khớp với tầng dưới. Phần thừa sẽ bị cắt.', function (c) {
  var W = 320, H = 480, a = c.canvas(W, H), g = a.g, tw, cur, d, lvl, over;
  function init() { tw = [{ x: 90, w: 140 }]; cur = { x: 0, w: 140 }; d = 1; lvl = 0; over = false; }
  function drop() { if (over) { init(); return; } var p = tw[tw.length - 1], l = Math.max(cur.x, p.x), r = Math.min(cur.x + cur.w, p.x + p.w), w = r - l; if (w <= 2) { over = true; c.st('Đổ tháp! Cao ' + lvl + ' tầng' + (c.best(lvl) ? ' · Kỷ lục mới!' : '') + ' (chạm để chơi lại)'); return; } tw.push({ x: l, w: w }); lvl++; cur = { x: 0, w: w }; c.st('Tầng ' + lvl); }
  c.on(a.cv, 'pointerdown', drop); c.keys(function (k) { if (k === 'A') drop(); });
  c.frame(function (dt) {
    if (!over) { cur.x += d * (110 + lvl * 8) * dt; if (cur.x < 0) { cur.x = 0; d = 1; } if (cur.x + cur.w > W) { cur.x = W - cur.w; d = -1; } }
    g.fillStyle = '#0d1117'; g.fillRect(0, 0, W, H); var off = Math.max(0, (tw.length - 14) * 24);
    tw.forEach(function (t, i) { g.fillStyle = 'hsl(' + (i * 25) + ',70%,55%)'; g.fillRect(t.x, H - 30 - i * 24 + off, t.w, 22); }); if (!over) { g.fillStyle = '#fff'; g.fillRect(cur.x, H - 30 - tw.length * 24 + off, cur.w, 22); }
  });
  c.st('Kỷ lục: ' + (c.bestVal() || 0) + ' tầng'); init();
});

game('maze', 'arcade', '🌀', 'Mê cung', 'Tìm đường từ góc trên trái đến ô 🏁. Mê cung được tạo ngẫu nhiên mỗi lần.', function (c) {
  var N = 15, S = 22, a = c.canvas(N * S, N * S), g = a.g, wl, px, py, t0, done;
  function gen() { wl = []; for (var i = 0; i < N * N; i++) wl.push(15); var seen = {}, st = [[0, 0]]; seen['0,0'] = 1; var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 2 - 3 + 0]; DY[3] = 0; DX = [0, 1, 0, -1]; DY = [-1, 0, 1, 0];
    while (st.length) { var cu = st[st.length - 1], o = shuffle([0, 1, 2, 3]).filter(function (k) { var x = cu[0] + DX[k], y = cu[1] + DY[k]; return x >= 0 && y >= 0 && x < N && y < N && !seen[x + ',' + y]; }); if (!o.length) { st.pop(); continue; } var k = o[0], nx = cu[0] + DX[k], ny = cu[1] + DY[k]; wl[cu[1] * N + cu[0]] &= ~(1 << k); wl[ny * N + nx] &= ~(1 << ((k + 2) % 4)); seen[nx + ',' + ny] = 1; st.push([nx, ny]); } }
  function init() { gen(); px = 0; py = 0; t0 = 0; done = false; draw(); c.st('Dùng phím mũi tên hoặc nút bên dưới'); }
  function step(d) { if (done) return; var k = { U: 0, R: 1, D: 2, L: 3 }[d]; if (k === undefined) return; if (!t0) t0 = Date.now(); if (wl[py * N + px] & (1 << k)) return; px += [0, 1, 0, -1][k]; py += [-1, 0, 1, 0][k]; draw(); if (px === N - 1 && py === N - 1) { done = true; var s = Math.round((Date.now() - t0) / 100) / 10; c.st('Thoát sau ' + s + ' giây! 🎉' + (c.best(s) ? ' Kỷ lục mới!' : '')); } }
  function draw() { g.fillStyle = '#0d1117'; g.fillRect(0, 0, N * S, N * S); g.strokeStyle = '#8b949e'; g.lineWidth = 2; g.beginPath(); for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) { var w = wl[y * N + x], X = x * S, Y = y * S; if (w & 1) { g.moveTo(X, Y); g.lineTo(X + S, Y); } if (w & 2) { g.moveTo(X + S, Y); g.lineTo(X + S, Y + S); } if (w & 4) { g.moveTo(X, Y + S); g.lineTo(X + S, Y + S); } if (w & 8) { g.moveTo(X, Y); g.lineTo(X, Y + S); } } g.stroke(); g.font = '16px sans-serif'; g.fillText('🏁', (N - 1) * S + 3, (N - 1) * S + 17); g.fillStyle = '#58a6ff'; g.beginPath(); g.arc(px * S + S / 2, py * S + S / 2, S / 3, 0, 6.3); g.fill(); }
  c.keys(step); c.swipe(a.cv, step); c.pad(step); c.btn('Mê cung mới', init); init();
}, true);

game('frogger', 'arcade', '🐸', 'Ếch qua đường', 'Điều khiển ếch băng qua 5 làn xe để lên đỉnh. Tránh xe!', function (c) {
  var W = 9, H = 8, S = 40, a = c.canvas(W * S, H * S), g = a.g, fx, fy, cars, sc, over;
  function init() { fx = 4; fy = H - 1; over = false; cars = []; for (var r = 1; r <= 5; r++) { var dir = r % 2 ? 1 : -1, sp = 1.2 + R(20) / 10; for (var k = 0; k < 3; k++) cars.push({ r: r, x: k * 3 + R(2), v: dir * sp * (1 + sc * 0.08), w: 1 + R(2) }); } }
  sc = 0; init();
  function mv(d) { if (over) { if (d === 'A') { sc = 0; init(); } return; } if (d === 'U') fy--; if (d === 'D') fy = Math.min(H - 1, fy + 1); if (d === 'L') fx = Math.max(0, fx - 1); if (d === 'R') fx = Math.min(W - 1, fx + 1); if (fy < 1) { sc++; c.best(sc); init(); } }
  c.keys(mv); c.swipe(a.cv, mv); c.pad(mv);
  c.frame(function (dt) {
    if (!over) { cars.forEach(function (k) { k.x += k.v * dt; if (k.x > W + 1) k.x = -k.w; if (k.x < -k.w - 1) k.x = W; if (k.r === fy && fx + 1 > k.x && fx < k.x + k.w) { over = true; c.st('Bị đâm! Qua ' + sc + ' lượt' + (c.best(sc) ? ' · Kỷ lục mới!' : '') + ' (Space chơi lại)'); } }); if (!over) c.st('Qua đường: ' + sc + ' lần'); }
    g.fillStyle = '#2a2f3a'; g.fillRect(0, 0, W * S, H * S); g.fillStyle = '#3a8a3a'; g.fillRect(0, 0, W * S, S); g.fillRect(0, (H - 1) * S, W * S, S);
    g.font = '28px sans-serif'; cars.forEach(function (k) { for (var i = 0; i < k.w; i++) g.fillText(k.v > 0 ? '🚗' : '🚙', (k.x + i) * S + 4, k.r * S + 30); }); g.fillText('🐸', fx * S + 4, fy * S + 30);
  });
  c.st('Qua đường: 0');
});

game('dodge', 'arcade', '☄️', 'Né thiên thạch', 'Kéo chấm xanh né những quả cầu lửa càng lâu càng tốt.', function (c) {
  var W = 360, H = 480, a = c.canvas(W, H), g = a.g, x = 180, y = 400, en, t, tm, over;
  function init() { en = []; t = 0; tm = 0; over = false; }
  function mv(e) { var r = a.cv.getBoundingClientRect(), p = e.touches ? e.touches[0] : e; x = clamp((p.clientX - r.left) * W / r.width, 8, W - 8); y = clamp((p.clientY - r.top) * H / r.height, 8, H - 8); }
  c.on(a.cv, 'pointermove', mv); c.on(a.cv, 'touchmove', function (e) { e.preventDefault(); mv(e); }, { passive: false });
  c.keys(function (d) { if (d === 'L') x -= 20; if (d === 'R') x += 20; if (d === 'U') y -= 20; if (d === 'D') y += 20; x = clamp(x, 8, W - 8); y = clamp(y, 8, H - 8); if (d === 'A' && over) init(); });
  c.frame(function (dt) {
    if (over) return; tm += dt; t -= dt; if (t <= 0) { var s = R(4), p = { x: 0, y: 0, vx: 0, vy: 0, r: 7 + R(6) }; if (s === 0) { p.x = R(W); p.y = -10; p.vy = 100 + R(80); p.vx = R(60) - 30; } else if (s === 1) { p.x = R(W); p.y = H + 10; p.vy = -(100 + R(80)); p.vx = R(60) - 30; } else if (s === 2) { p.x = -10; p.y = R(H); p.vx = 100 + R(80); p.vy = R(60) - 30; } else { p.x = W + 10; p.y = R(H); p.vx = -(100 + R(80)); p.vy = R(60) - 30; } en.push(p); t = Math.max(0.15, 0.6 - tm * 0.01); }
    en.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; if (Math.hypot(p.x - x, p.y - y) < p.r + 5) over = true; }); en = en.filter(function (p) { return p.x > -30 && p.x < W + 30 && p.y > -30 && p.y < H + 30; });
    var s = Math.round(tm * 10) / 10; if (over) c.st('Bị trúng! Sống ' + s + ' giây' + (c.best(s) ? ' · Kỷ lục mới!' : '') + ' (Space chơi lại)'); else c.st('Sống ' + s + ' giây');
    g.fillStyle = '#05070f'; g.fillRect(0, 0, W, H); g.fillStyle = '#ff7b3a'; en.forEach(function (p) { g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.3); g.fill(); }); g.fillStyle = '#58f0c8'; g.beginPath(); g.arc(x, y, 6, 0, 6.3); g.fill();
  });
  c.btn('Chơi lại', init); c.st('Kỷ lục: ' + (c.bestVal() || 0) + ' giây'); init();
});

game('colormatch', 'trí', '🟣', 'Bấm đúng màu', 'Màu hiện ra khớp với tên chữ không? Chọn Đúng hay Sai thật nhanh.', function (c) {
  var N = [['ĐỎ', '#e5484d'], ['XANH', '#3b82f6'], ['LỤC', '#46a758'], ['VÀNG', '#f5a524']], sc = 0, left = 20, run = false, ok, w = c.el('div', 'big', '—'), row = c.el('div', 'row');
  function nq() { var a = pick(N), b = Math.random() < 0.5 ? a : pick(N); ok = a === b; w.textContent = a[0]; w.style.color = b[1]; }
  function ans(v) { if (!run) return; if (v === ok) sc++; else sc = Math.max(0, sc - 1); nq(); c.st('Điểm ' + sc + ' · ' + left + 's'); }
  c.btn('✔ Đúng', function () { ans(true); }, 'pri', row); c.btn('✘ Sai', function () { ans(false); }, 'pri', row);
  c.btn('Bắt đầu', function () { if (run) return; run = true; sc = 0; left = 20; nq(); var id = c.every(function () { left--; c.st('Điểm ' + sc + ' · ' + left + 's'); if (left <= 0) { clearInterval(id); run = false; w.textContent = 'Hết giờ'; w.style.color = ''; c.st('Điểm ' + sc + (c.best(sc) ? ' · Kỷ lục mới!' : '')); } }, 1000); });
  c.st('Kỷ lục: ' + (c.bestVal() || 0));
});

// ================= HUB =================
var CATS = [['all', 'Tất cả'], ['cờ', 'Cờ & bàn'], ['trí', 'Nhanh tay & trí nhớ'], ['arcade', 'Arcade']];
var CSS = '.bcg{--g-bg:rgb(var(--bg,16 18 24));--g-fg:rgb(var(--ink,235 237 242));--g-mu:rgb(var(--muted,150 156 170));--g-sf:rgb(var(--surface,28 31 40));--g-ln:rgb(var(--line,52 57 70));--g-pr:rgb(var(--primary,99 102 241));--g-on:rgb(var(--on-primary,255 255 255));color:var(--g-fg);font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
'.bcg *{box-sizing:border-box}.bcg .hd{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.bcg .hd h2{margin:0;font-size:20px;flex:1 1 100%}.bcg .sr{flex:1 1 180px;padding:9px 12px;border-radius:10px;border:1px solid var(--g-ln);background:var(--g-sf);color:var(--g-fg)}' +
'.bcg .tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}.bcg .tab{padding:6px 12px;border-radius:999px;border:1px solid var(--g-ln);background:transparent;color:var(--g-mu);cursor:pointer}.bcg .tab.on{background:var(--g-pr);color:var(--g-on);border-color:transparent}' +
'.bcg .lst,.bcg .tabs,.bcg .card{touch-action:pan-y}.bcg .lst{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.bcg .card{display:flex;flex-direction:column;gap:4px;text-align:left;padding:12px;border-radius:14px;border:1px solid var(--g-ln);background:var(--g-sf);color:inherit;cursor:pointer;transition:transform .15s,border-color .15s}.bcg .card:hover{transform:translateY(-2px);border-color:var(--g-pr)}.bcg .card .ic{font-size:28px}.bcg .card b{font-size:14px}.bcg .card small{color:var(--g-mu);font-size:12px}' +
'.bcg .play{max-width:560px;margin:0 auto}.bcg .bar{display:flex;align-items:center;gap:8px;margin-bottom:8px}.bcg .bar h3{margin:0;font-size:17px;flex:1}.bcg .desc{color:var(--g-mu);font-size:13px;margin:0 0 8px}.bcg .stat{min-height:22px;font-weight:600;margin:6px 0 10px}.bcg .host{display:flex;flex-direction:column;gap:10px;align-items:stretch}' +
'.bcg .b{padding:9px 14px;border-radius:10px;border:1px solid var(--g-ln);background:var(--g-sf);color:var(--g-fg);cursor:pointer;font:inherit;touch-action:manipulation}.bcg .b:hover{border-color:var(--g-pr)}.bcg .b.pri{background:var(--g-pr);color:var(--g-on);border-color:transparent}.bcg .b.sq{min-width:38px;padding:8px 0}.bcg .b.huge{font-size:30px;padding:14px 22px;flex:1}.bcg .b:disabled{opacity:.35}' +
'.bcg .row{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}.bcg .grid{display:grid;gap:3px;width:100%;max-width:440px;margin:0 auto}.bcg .cell{aspect-ratio:1;display:flex;align-items:center;justify-content:center;border-radius:6px;border:1px solid var(--g-ln);background:var(--g-sf);color:var(--g-fg);font-size:20px;font-weight:700;padding:0;cursor:pointer;min-width:0}' +
'.bcg .cell.sm{font-size:12px;border-radius:3px}.bcg .cx{color:#e5484d}.bcg .co{color:#3b82f6}.bcg .cv{width:100%;max-width:440px;margin:0 auto;display:block;border-radius:10px;border:1px solid var(--g-ln);touch-action:none;background:#0d1117}' +
'.bcg .disc{border-radius:50%}.bcg .d1{background:#e5484d}.bcg .d2{background:#f5c518}.bcg .rv{background:#2f7d4a}.bcg .rv.d1{background:radial-gradient(circle,#111 55%,#2f7d4a 58%)}.bcg .rv.dw{background:radial-gradient(circle,#f4f4f4 55%,#2f7d4a 58%)}.bcg .rv.hint{box-shadow:inset 0 0 0 3px rgba(255,255,255,.45)}' +
'.bcg .mn{font-size:15px;background:var(--g-ln)}.bcg .mn.op{background:var(--g-sf)}.bcg .mn[data-n="1"]{color:#3b82f6}.bcg .mn[data-n="2"]{color:#46a758}.bcg .mn[data-n="3"]{color:#e5484d}.bcg .mn[data-n="4"]{color:#8e4ec6}' +
'.bcg .t{font-size:clamp(14px,4vw,24px);background:var(--g-ln)}.bcg .t[data-v="2"]{background:#eee4da;color:#776e65}.bcg .t[data-v="4"]{background:#ede0c8;color:#776e65}.bcg .t[data-v="8"]{background:#f2b179;color:#fff}.bcg .t[data-v="16"]{background:#f59563;color:#fff}.bcg .t[data-v="32"]{background:#f67c5f;color:#fff}.bcg .t[data-v="64"]{background:#f65e3b;color:#fff}.bcg .t[data-v="128"],.bcg .t[data-v="256"],.bcg .t[data-v="512"]{background:#edcf72;color:#fff}.bcg .t[data-v="1024"],.bcg .t[data-v="2048"]{background:#edc22e;color:#fff}.bcg .t[data-v="0"]{color:transparent}' +
'.bcg .sdk{max-width:400px}.bcg .sd{font-size:16px;border-radius:2px;gap:0}.bcg .sd.fx{background:var(--g-ln)}.bcg .sd.sel{outline:2px solid var(--g-pr);outline-offset:-2px}.bcg .sd.bad{color:#e5484d}.bcg .sd.br{border-right:2px solid var(--g-fg)}.bcg .sd.bb{border-bottom:2px solid var(--g-fg)}' +
'.bcg .sl.empty{visibility:hidden}.bcg .lt{background:#334}.bcg .lt.on{background:#ffd166;box-shadow:0 0 12px #ffd16688}.bcg .mm{font-size:28px}.bcg .mm.on{background:var(--g-pr)}.bcg .sp{border:0}.bcg .sp0{background:#e5484d}.bcg .sp1{background:#46a758}.bcg .sp2{background:#3b82f6}.bcg .sp3{background:#f5a524}.bcg .sp{opacity:.45;aspect-ratio:2/1}.bcg .sp.lit{opacity:1;filter:brightness(1.4)}' +
'.bcg .word{font:700 28px ui-monospace,monospace;letter-spacing:.1em;text-align:center}.bcg .kb{display:flex;flex-wrap:wrap;gap:5px;justify-content:center}.bcg .wd{display:flex;flex-direction:column;gap:5px;align-items:center}.bcg .wr{display:flex;gap:5px}.bcg .wl{width:44px;height:44px;display:flex;align-items:center;justify-content:center;border:2px solid var(--g-ln);font-weight:700;font-size:22px;border-radius:6px}.bcg .wl.g{background:#46a758;color:#fff;border-color:#46a758}.bcg .wl.y{background:#c9a227;color:#fff;border-color:#c9a227}.bcg .wl.x{background:var(--g-ln)}' +
'.bcg .inp{padding:10px 12px;border-radius:10px;border:1px solid var(--g-ln);background:var(--g-sf);color:var(--g-fg);font:inherit;flex:1;min-width:0;width:100%}.bcg .note{text-align:center;color:var(--g-mu)}.bcg .big{font-size:32px;font-weight:800;text-align:center;padding:14px 0}.bcg .big.card{font-size:44px}.bcg .sticks{font-size:22px;text-align:center;word-break:break-all}' +
'.bcg .hn{display:flex;gap:8px;height:190px}.bcg .peg{flex:1;display:flex;flex-direction:column-reverse;align-items:center;gap:3px;padding:6px 0;border-radius:10px;border:1px solid var(--g-ln);background:var(--g-sf);cursor:pointer;position:relative}.bcg .peg.sel{border-color:var(--g-pr);box-shadow:0 0 0 2px var(--g-pr)}.bcg .disk{display:block;height:20px;border-radius:6px}' +
'.bcg .mmh{display:flex;flex-direction:column;gap:4px;align-items:center}.bcg .mmr{display:flex;gap:6px;align-items:center}.bcg .mmr i,.bcg .slot{width:28px;height:28px;border-radius:50%;display:inline-block;border:1px solid var(--g-ln);background:var(--g-sf)}.bcg .mmr span{font-size:12px;letter-spacing:2px;min-width:60px}.bcg .mmr em{color:#bbb;font-style:normal}' +
'.bcg .bj p{margin:4px 0;font-size:17px;text-align:center}.bcg .target{font:600 19px/1.6 ui-monospace,monospace;text-align:center}.bcg .target .ok{color:#46a758}.bcg .target .no{color:#e5484d;text-decoration:underline}.bcg .oc{width:100%}.bcg .oc .cell{border:0}' +
'.bcg .rx{height:220px;border-radius:14px;border:0;font:700 22px system-ui;color:#fff;cursor:pointer}.bcg .rx.wait{background:#3b82f6}.bcg .rx.red{background:#e5484d}.bcg .rx.go{background:#46a758}.bcg .cookie{font-size:110px;background:none;border:0;cursor:pointer;transition:transform .08s;align-self:center}.bcg .cookie.pop{transform:scale(.9)}' +
'.bcg .wh{font-size:30px;background:#6b4a2b}.bcg .aim{position:relative;height:300px;border-radius:12px;border:1px solid var(--g-ln);background:var(--g-sf);overflow:hidden}.bcg .tgt{position:absolute;border-radius:50%;border:0;background:radial-gradient(circle,#fff 12%,#e5484d 14%,#e5484d 36%,#fff 38%,#e5484d 60%);cursor:crosshair}' +
'.bcg .tug{position:relative;height:24px;border-radius:12px;background:linear-gradient(90deg,#46a758 50%,#e5484d 50%)}.bcg .tug .mk{position:absolute;top:-4px;width:14px;height:32px;background:#fff;border-radius:4px;border:2px solid #222;transform:translateX(-50%)}' +
'.bcg .pad{display:grid;grid-template-columns:repeat(3,56px);grid-template-areas:". U ." "L A R" ". D .";gap:6px;justify-content:center;margin:4px auto}.bcg .pbU{grid-area:U}.bcg .pbL{grid-area:L}.bcg .pbD{grid-area:D}.bcg .pbR{grid-area:R}.bcg .pbA{grid-area:A}.bcg .pb{height:46px;font-size:20px;padding:0;user-select:none}' +
'.bcg .msg{text-align:center}.bcg .best{font-size:11px;color:var(--g-mu)}';

function mount(root, opts) {
  opts = opts || {};
  if (!document.getElementById('bcg-css')) { var s = document.createElement('style'); s.id = 'bcg-css'; s.textContent = CSS; document.head.appendChild(s); }
  root.classList.add('bcg'); var cat = 'all', q = '', ctx = null;
  function fmtBest(g) { var b = loadBest()[g.id]; return b === undefined ? '' : 'Kỷ lục: ' + b; }
  function list() {
    if (ctx) { ctx.dispose(); ctx = null; }
    root.innerHTML = '<div class="hd"><h2>🎮 Khu trò chơi (' + G.length + ' trò, chơi được cả khi mất mạng)</h2><input class="sr" placeholder="Tìm trò chơi…" value="' + esc(q) + '"></div><div class="tabs"></div><div class="lst"></div>';
    var tabs = root.querySelector('.tabs'), lst = root.querySelector('.lst'), sr = root.querySelector('.sr');
    CATS.forEach(function (t) { var b = document.createElement('button'); b.className = 'tab' + (cat === t[0] ? ' on' : ''); b.textContent = t[1]; b.onclick = function () { cat = t[0]; fill(); }; tabs.appendChild(b); });
    function fill() {
      Array.prototype.forEach.call(tabs.children, function (b, i) { b.className = 'tab' + (CATS[i][0] === cat ? ' on' : ''); });
      lst.innerHTML = ''; var n = 0;
      G.forEach(function (g) {
        if (cat !== 'all' && g.cat !== cat) return; if (q && (g.name + ' ' + g.desc).toLowerCase().indexOf(q.toLowerCase()) < 0) return; n++;
        var b = document.createElement('button'); b.className = 'card'; b.innerHTML = '<span class="ic">' + g.ic + '</span><b>' + esc(g.name) + '</b><small>' + esc(fmtBest(g)) + '</small>'; b.onclick = function () { play(g); }; lst.appendChild(b);
      });
      if (!n) lst.innerHTML = '<p class="note">Không có trò nào khớp.</p>';
    }
    sr.oninput = function () { q = sr.value; fill(); }; fill();
  }
  function play(g) {
    root.innerHTML = '<div class="play"><div class="bar"><button class="b" id="bk">← Danh sách</button><h3>' + g.ic + ' ' + esc(g.name) + '</h3><button class="b" id="rs" title="Chơi lại">↻</button></div><p class="desc">' + esc(g.desc) + '</p><div class="stat"></div><div class="host"></div></div>';
    var host = root.querySelector('.host'), st = root.querySelector('.stat');
    function start() { if (ctx) ctx.dispose(); ctx = mkCtx(g, host, st); try { g.fn(ctx); } catch (e) { st.textContent = 'Lỗi trò chơi: ' + e.message; if (window.console) console.error(e); } }
    root.querySelector('#bk').onclick = list; root.querySelector('#rs').onclick = start; start();
    try { window.scrollTo(0, 0); } catch (e) {}
  }
  list();
  if (opts.open) { var f = G.filter(function (g) { return g.id === opts.open; })[0]; if (f) play(f); }
  return { destroy: function () { if (ctx) ctx.dispose(); root.innerHTML = ''; } };
}
window.BCGames = { mount: mount, list: G, count: function () { return G.length; } };
})();
