/* 생각을 현실로 만드는 개발자: full-screen opening film drawn on canvas, played on every visit to Home.
   One plain line links the pieces of work; no controls, no sound. */
{
const root = document.getElementById('intro');
const html = document.documentElement;
const hash = location.hash.replace('#', '');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (root && (reduce || (hash && hash !== 'home'))) {
  root.remove();
} else if (root) {
  html.classList.add('intro-on');
  /* keep Tab on the Skip button while the film covers the page */
  const behind = [...document.body.children].filter(e => e !== root && e.tagName !== 'SCRIPT');
  behind.forEach(e => { e.inert = true; });

  const BPM = 96, SPB = 60 / BPM, END = 27; /* opening holds one extra beat; later plates run on b - 1, and after the OneStop plate on b - 4 */
  const cv = root.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const skipBtn = root.querySelector('.iskip');

  /* palette: the site's night and lavender, one warm signal ink, one paper */
  const NIGHT = '#010102', PAPER = '#eceef8', INK = '#f7f8f8', INK2 = '#d0d6e0', INK3 = '#8a8f98', LINE = '#23252a';
  const LAV = '#828fff', LAV2 = '#5e6ad2', WARM = '#ff6b4a', DARK = '#010102';
  const SANS = '"Pretendard Variable", Pretendard, system-ui, sans-serif';
  const MONO = '"JetBrains Mono", "Pretendard Variable", ui-monospace, monospace';
  const DISPLAY = 'Hahmlet, "Noto Serif KR", AppleMyungjo, serif';

  let W = 0, H = 0, U = 0, portrait = false, dpr = 1;
  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = root.clientWidth; H = root.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    portrait = H > W * 1.1;
    U = Math.min(W, H * 1.7) / 100;
  };
  const ro = new ResizeObserver(size); ro.observe(root); size();

  /* helpers */
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const pr = (b, s, d) => cl((b - s) / d);
  const eo = x => 1 - (1 - x) ** 3;
  const bo = x => { const c = 1.7; return x <= 0 ? 0 : 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
  const lerp = (a, b, t) => a + (b - a) * t;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const font = (px, w = 400, fam = SANS) => `${w} ${Math.round(px)}px ${fam}`;
  function text(s, x, y, px, { w = 400, fam = SANS, c = INK, a = 'left', base = 'alphabetic', alpha = 1, sc = 1 } = {}) {
    if (alpha <= 0 || sc <= 0) return;
    ctx.save(); ctx.globalAlpha *= alpha; ctx.font = font(px, w, fam); ctx.fillStyle = c;
    ctx.textAlign = a; ctx.textBaseline = base;
    if (sc !== 1) { ctx.translate(x, y); ctx.scale(sc, sc); ctx.fillText(s, 0, 0); } else ctx.fillText(s, x, y);
    ctx.restore();
  }
  /* mis-registered two-ink print of a headline */
  function riso(s, x, y, px, c, off, o = {}) {
    const d = Math.max(2, px * 0.035);
    text(s, x + d, y + d * 0.7, px, { ...o, c: off });
    text(s, x, y, px, { ...o, c });
  }
  function typed(s, t) { return s.slice(0, Math.floor(s.length * cl(t))); }
  function fitPx(s, maxW, px, w = 800) { ctx.font = font(px, w); const m = ctx.measureText(s).width; return m > maxW ? px * maxW / m : px; }
  function line(pts, t, c, lw) {
    if (t <= 0 || pts.length < 2) return null;
    const n = (pts.length - 1) * cl(t), k = Math.floor(n), f = n - k;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= k; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    let hx = pts[k][0], hy = pts[k][1];
    if (k < pts.length - 1) { hx = lerp(pts[k][0], pts[k + 1][0], f); hy = lerp(pts[k][1], pts[k + 1][1], f); ctx.lineTo(hx, hy); }
    ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
    return [hx, hy];
  }
  function dot(x, y, r, c, alpha = 1) { ctx.save(); ctx.globalAlpha *= alpha; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); ctx.restore(); }
  function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

  /* film grain, drawn once */
  const grain = document.createElement('canvas'); grain.width = grain.height = 160;
  { const g = grain.getContext('2d'), id = g.createImageData(160, 160);
    for (let i = 0; i < id.data.length; i += 4) { const v = rnd() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    g.putImageData(id, 0, 0); }
  let grainPat = null;

  /* real screenshots of the person's own projects */
  const IMG = {};
  [['dd', 'assets/img/dd.jpg'], ['dr', 'assets/img/dr.jpg'], ['fit', 'assets/img/fit.jpg'], ['ds', 'assets/img/ds.jpg'], ['os', 'assets/img/os.jpg'], ['osp', 'assets/img/os-phone.jpg']].forEach(([k, src]) => {
    const im = new Image(); im.decoding = 'async'; im.src = src; IMG[k] = im;
  });
  function drawImg(im, x, y, w, h, contain) {
    if (!im || !im.complete || !im.naturalWidth) { ctx.fillStyle = '#141516'; ctx.fillRect(x, y, w, h); return; }
    const ir = im.naturalWidth / im.naturalHeight, r = w / h;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#141516'; ctx.fillRect(x, y, w, h);
    let dw, dh;
    if (contain ? ir < r : ir > r) { dh = h; dw = h * ir; } else { dw = w; dh = w / ir; }
    ctx.drawImage(im, x + (w - dw) / 2, contain ? y + (h - dh) / 2 : y, dw, dh);
    ctx.restore();
  }

  /* print-proof chrome */
  function hud(b, fg, n, name, alpha) {
    if (alpha <= 0) return;
    ctx.save(); ctx.globalAlpha = alpha; ctx.strokeStyle = fg; ctx.lineWidth = 1;
    const m = Math.max(14, U * 1.6), r = 6;
    [[m, m], [W - m, m], [m, H - m], [W - m, H - m]].forEach(([x, y]) => {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.moveTo(x - r * 2, y); ctx.lineTo(x + r * 2, y); ctx.moveTo(x, y - r * 2); ctx.lineTo(x, y + r * 2); ctx.stroke();
    });
    const px = portrait ? 11 : Math.max(11, U * 0.85), ty = m + 4;
    text('남찬호 작업 기록', m + 22, ty, px, { fam: MONO, c: fg, base: 'middle' });
    if (n) text(`판 ${n} / 05  ${name}`, W - m - 22, ty, px, { fam: MONO, c: fg, a: 'right', base: 'middle' });
    ctx.restore();
  }
  function caption(s, b, s0, fg) {
    const px = portrait ? 12 : Math.max(12, U * 0.95), m = Math.max(14, U * 1.6) + 22;
    const y = H - (portrait ? 92 : 86);
    ctx.save(); ctx.font = font(px, 400, MONO);
    const maxW = portrait ? W - m * 2 : Math.min(W * 0.5, W - m * 2);
    const words = typed(s, pr(b, s0, 1.4)).split(' ');
    const rows = []; let cur = '';
    words.forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (ctx.measureText(t).width > maxW && cur) { rows.push(cur); cur = wd; } else cur = t; });
    if (cur) rows.push(cur);
    ctx.restore();
    rows.forEach((r, i) => text(r, m, y - (rows.length - 1 - i) * px * 1.5, px, { fam: MONO, c: fg }));
  }
  /* stepped wipe from the previous plate's ground */
  function wipe(b, s, prevGround) {
    const t = (b - s) / 0.4; if (t >= 1 || t < 0) return;
    const n = 7, bw = W / n;
    ctx.fillStyle = prevGround;
    for (let i = 0; i < n; i++) { const k = eo(cl(t * 1.6 - i * 0.09)); ctx.fillRect(i * bw - 0.5, H * k, bw + 1, H * (1 - k)); }
  }

  /* ---------- plates ---------- */
  /* the title: each word arrives thin, like a thought, and settles into print; 생각을 stays light */
  const WORDS = [['생각을', 0, 300], ['현실로', 0, 700], ['만드는', 1, 700], ['개발자', 1, 700]], WT = [0.95, 1.35, 1.75, 2.15];

  function s0(b) { /* opening: a point, a line, the sentence */
    ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, W, H);
    const words = WORDS, nl = 2, lh = 1.16;
    const cx = W / 2, cy = H * (portrait ? 0.6 : 0.62);
    /* lay out at the final weights so a word never shifts while its weight changes */
    const wordW = (s, wt, px) => { ctx.font = font(px, wt, DISPLAY); return ctx.measureText(s).width; };
    const spW = px => { ctx.font = font(px, 700, DISPLAY); return ctx.measureText(' ').width; };
    const rowW = (r, px) => { const ws = words.filter(x => x[1] === r); return ws.reduce((a, [s, , wt]) => a + wordW(s, wt, px), 0) + spW(px) * (ws.length - 1); };
    const widest = Math.max(rowW(0, 100), rowW(1, 100));
    const px = Math.min(100 * W * (portrait ? 0.86 : 0.72) / widest, H * (portrait ? 0.34 : 0.44) / nl / lh);
    const half = eo(pr(b, 0.6, 0.9)) * W / 2;
    if (half > 0) { ctx.strokeStyle = LAV; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx - half, cy); ctx.lineTo(cx + half, cy); ctx.stroke(); }
    dot(cx, cy, Math.max(6, U * 0.7) * bo(pr(b, 0, 0.5)), WARM);
    const sp = spW(px), cur = [cx - rowW(0, px) / 2, cx - rowW(1, px) / 2];
    words.forEach(([w, r, wt], i) => {
      const ww = wordW(w, wt, px), x = cur[r]; cur[r] += ww + sp;
      const t = pr(b, WT[i], 0.8); if (t <= 0) return;
      const k = eo(t), y = cy - px * 0.34 - (nl - 1 - r) * px * lh + (1 - k) * px * 0.14;
      const o = { w: Math.round(lerp(120, wt, k)), fam: DISPLAY, a: 'center', alpha: cl(t * 1.8) };
      if (wt < 500) text(w, x + ww / 2, y, px, { ...o, c: INK2 });
      else { text(w, x + ww / 2 + Math.max(2, px * 0.03) * k, y + Math.max(2, px * 0.03) * 0.7 * k, px, { ...o, c: LAV2, alpha: o.alpha * k }); text(w, x + ww / 2, y, px, { ...o, c: INK }); }
    });
    const gp = portrait ? 13 : Math.max(13, U * 1.05), gy = cy + gp * 2.6;
    text(typed('남찬호, 2023년부터 2026년까지의 작업', pr(b, 2.4, 1)), cx, gy, gp, { fam: MONO, c: INK, a: 'center' });
    text(typed('웹 서비스, 업무 시스템, 게임, 데이터 수집', pr(b, 2.8, 1)), cx, gy + gp * 1.8, gp, { fam: MONO, c: INK3, a: 'center' });
    hud(b, INK3, 0, '', pr(b, 0.5, 1));
  }

  /* plate 01: three log formats become one common record, drawn on a map and a time series */
  const PATH = []; for (let i = 0; i <= 40; i++) { const u = i / 40; PATH.push([0.06 + u * 0.88, 0.52 - 0.26 * Math.sin(u * 5.2 + 0.5) - 0.1 * Math.sin(u * 13.5)]); }
  const SERIES = []; { seed = 23; let v = 0.5; for (let i = 0; i <= 40; i++) { v = cl(v + (rnd() - 0.5) * 0.22, 0.12, 0.92); SERIES.push(v); } }

  function s1(b) {
    ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, W, H);
    const m = Math.max(14, U * 1.6) + 22;
    const tp = portrait ? Math.min(W * 0.15, 64) : Math.min(U * 7.2, H * 0.12);
    const tx = m, ty = portrait ? H * 0.2 : H * 0.3;
    riso('로그 시각화', tx, ty, fitPx('로그 시각화', portrait ? W - m * 2 : W * 0.34, tp), INK, LAV2, { w: 800, alpha: pr(b, 3.05, 0.3) });
    /* map panel */
    const R = portrait ? { x: m, y: H * 0.38, w: W - m * 2, h: H * 0.3 } : { x: W * 0.46, y: H * 0.16, w: W * 0.46, h: H * 0.5 };
    ctx.save(); ctx.globalAlpha = pr(b, 3.1, 0.4);
    ctx.strokeStyle = LINE; ctx.lineWidth = 1; const gs = Math.max(24, R.w / 16);
    for (let x = R.x; x <= R.x + R.w + 0.5; x += gs) { ctx.beginPath(); ctx.moveTo(x, R.y); ctx.lineTo(x, R.y + R.h); ctx.stroke(); }
    for (let y = R.y; y <= R.y + R.h + 0.5; y += gs) { ctx.beginPath(); ctx.moveTo(R.x, y); ctx.lineTo(R.x + R.w, y); ctx.stroke(); }
    ctx.strokeStyle = '#3e3e44'; ctx.strokeRect(R.x, R.y, R.w, R.h);
    ctx.restore();
    const pts = PATH.map(([u, v]) => [R.x + u * R.w, R.y + v * R.h]);
    const t = eo(pr(b, 3.6, 2.2));
    const head = line(pts, t, LAV, 2);
    if (head) { dot(head[0], head[1], 9, WARM, 0.25); dot(head[0], head[1], 4.5, WARM); }
    /* time series */
    const A = { x: R.x, y: R.y + R.h + (portrait ? 22 : U * 2.4), w: R.w, h: portrait ? H * 0.07 : H * 0.1 };
    const ap = SERIES.map((v, i) => [A.x + A.w * i / (SERIES.length - 1), A.y + A.h * (1 - v)]);
    ctx.save(); ctx.globalAlpha = pr(b, 3.4, 0.3); ctx.strokeStyle = LINE; ctx.beginPath(); ctx.moveTo(A.x, A.y + A.h); ctx.lineTo(A.x + A.w, A.y + A.h); ctx.stroke(); ctx.restore();
    line(ap, t, LAV2, 1.5);
    text('시계열', A.x, A.y - 6, 11, { fam: MONO, c: INK3, alpha: pr(b, 3.4, 0.3) });
    /* three log formats stamped in, wired to the common record */
    const src = ['DJI', 'ArduPilot', 'PX4'], sp = portrait ? 13 : Math.max(13, U * 1.05);
    src.forEach((s, i) => {
      const st = 3.5 + i * 0.5, k = bo(pr(b, st, 0.3));
      const sx = portrait ? m + i * (W - m * 2) / 3 : m, sy = portrait ? H * 0.28 : ty + tp * 0.9 + i * sp * 2.6;
      if (k <= 0) return;
      ctx.save(); ctx.translate(sx, sy); ctx.scale(k, k);
      ctx.font = font(sp, 400, MONO); const w = ctx.measureText(s).width + 20;
      rrect(0, -sp * 0.95, w, sp * 1.9, 6); ctx.strokeStyle = LAV; ctx.lineWidth = 1; ctx.stroke();
      text(s, 10, 0, sp, { fam: MONO, c: INK, base: 'middle' }); ctx.restore();
      const wt = eo(pr(b, st + 0.2, 0.8));
      if (wt > 0) {
        ctx.font = font(sp, 400, MONO); const ex = sx + ctx.measureText(s).width + 20;
        const x0 = portrait ? sx + (ctx.measureText(s).width + 20) / 2 : ex, y0 = portrait ? sy + sp : sy;
        const x1 = pts[0][0], y1 = pts[0][1];
        ctx.save(); ctx.globalAlpha = portrait ? 0.3 : 0.6; ctx.strokeStyle = LAV2; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
        ctx.beginPath(); ctx.moveTo(x0, y0);
        const cx1 = portrait ? x0 : lerp(x0, x1, 0.5), cy1 = portrait ? lerp(y0, y1, 0.6) : y0;
        const ex2 = lerp(x0, x1, wt), ey2 = lerp(y0, y1, wt);
        ctx.quadraticCurveTo(lerp(x0, cx1, wt), lerp(y0, cy1, wt), ex2, ey2); ctx.stroke(); ctx.restore();
      }
    });
    text('공통 형식', pts[0][0] + 10, pts[0][1] + 18, 11, { fam: MONO, c: INK3, alpha: pr(b, 4.6, 0.3) });
    caption('세 가지 형식의 비행 로그를 공통 형식으로 정리해 지도와 3D로 다시 보여 주는 회사 서비스. 도식.', b, 3.3, INK3);
    hud(b, INK3, '01', '로그 시각화', 1);
    wipe(b, 3, NIGHT);
  }

  /* plate 02: the business flow stamps across a parcel grid */
  const STAGES = ['등록', '모집', '매칭', '전자계약', '실적'], ST = [6.35, 6.8, 7.25, 7.7, 8.15];
  const CELLS = []; { seed = 41; for (let i = 0; i < 40; i++) CELLS.push({ st: Math.floor(rnd() * 5.6), j: rnd() }); }
  function s2(b) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    const m = Math.max(14, U * 1.6) + 22;
    const tp = portrait ? Math.min(W * 0.13, 56) : Math.min(U * 6.6, H * 0.11);
    const ty = portrait ? H * 0.2 : H * 0.3;
    const title = portrait ? ['지도 기반', '업무 시스템'] : ['지도 기반', '업무 시스템'];
    title.forEach((s, i) => riso(s, m, ty + i * tp * 1.08, fitPx(s, portrait ? W - m * 2 : W * 0.34, tp), DARK, LAV, { w: 800, alpha: pr(b, 6.05, 0.3) }));
    const R = portrait ? { x: m, y: H * 0.42, w: W - m * 2, h: H * 0.24 } : { x: W * 0.46, y: H * 0.17, w: W * 0.46, h: H * 0.42 };
    const cols = 8, rows = 5, cw = R.w / cols, ch = R.h / rows;
    ctx.save(); ctx.translate(R.x + R.w / 2, R.y + R.h / 2); ctx.rotate(-0.035); ctx.translate(-R.w / 2, -R.h / 2);
    CELLS.forEach((c, i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * ch, a = pr(b, 6.1 + c.j * 0.4, 0.25);
      if (a <= 0) return;
      ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(1,1,2,.35)'; ctx.lineWidth = 1; ctx.strokeRect(x + 3, y + 3, cw - 6, ch - 6);
      let k = -1; for (let s = 0; s < 5; s++) if (b >= ST[s] && c.st >= s) k = s;
      if (k >= 1) { ctx.fillStyle = 'rgba(94,106,210,.16)'; ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6); }
      if (k >= 2) { ctx.strokeStyle = LAV2; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 8, y + ch - 8); ctx.lineTo(x + cw - 8, y + 8); ctx.stroke(); }
      if (k >= 3) { ctx.beginPath(); ctx.arc(x + cw / 2, y + ch / 2, Math.min(cw, ch) * 0.22, 0, Math.PI * 2); ctx.strokeStyle = WARM; ctx.lineWidth = 2; ctx.stroke(); }
      if (k >= 4) { ctx.fillStyle = LAV2; ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6); }
    });
    ctx.restore(); ctx.globalAlpha = 1;
    /* stage stamps on one row, joined by the line */
    const sy = R.y + R.h + (portrait ? 44 : U * 4.6), sp = portrait ? 12 : Math.max(13, U * 1.05);
    const sx = i => R.x + (R.w - 4) * i / 4;
    const pts = STAGES.map((_, i) => [sx(i), sy]);
    line(pts, pr(b, 6.35, 1.85), LAV2, 2);
    STAGES.forEach((s, i) => {
      const k = bo(pr(b, ST[i], 0.3)); if (k <= 0) return;
      dot(sx(i), sy, 5, i === 4 ? WARM : LAV2);
      ctx.save(); ctx.translate(sx(i), sy + sp * 2); ctx.scale(k, k); text(s, 0, 0, sp, { w: 600, c: DARK, a: i === 0 ? 'left' : i === 4 ? 'right' : 'center' }); ctx.restore();
    });
    caption('파일럿과 발주자를 잇는 회사 업무 시스템. 상태가 바뀌면 같은 트랜잭션에서 다시 계산. 도식.', b, 6.3, '#3e3e44');
    hud(b, '#62666d', '02', '업무 흐름', 1);
    wipe(b, 6, NIGHT);
  }

  /* plate 03: real screens of the games, stamped on the beat */
  const GAMES = [['dd', '하늘길 택배', 9.2], ['dr', '드론 키우기', 9.7], ['fit', 'FIT Manager 2027', 10.2], ['ds', '드론 서바이벌', 10.7]];
  function s3(b) {
    ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, W, H);
    const m = Math.max(14, U * 1.6) + 22;
    const tp = portrait ? Math.min(W * 0.14, 60) : Math.min(U * 7.2, H * 0.12);
    const ty = portrait ? H * 0.17 : H * 0.3;
    riso('게임 네 편', m, ty, fitPx('게임 네 편', portrait ? W - m * 2 : W * 0.3, tp), INK, LAV2, { w: 800, alpha: pr(b, 9.05, 0.3) });
    text(typed('개인 작업, 2026년 11–12월', pr(b, 9.2, 0.8)), m, ty + (portrait ? 26 : tp * 0.7), portrait ? 13 : Math.max(13, U * 1.05), { fam: MONO, c: INK3 });
    const R = portrait ? { x: m, y: H * 0.25, w: W - m * 2, h: H * 0.5 } : { x: W * 0.4, y: H * 0.13, w: W * 0.53, h: H * 0.62 };
    /* the line runs behind the frames */
    const wp = []; for (let i = 0; i <= 60; i++) { const u = i / 60; wp.push([lerp(-20, W + 20, u), R.y + R.h * (0.5 + 0.38 * Math.sin(u * Math.PI * 3 + 0.6))]); }
    ctx.save(); ctx.globalAlpha = 0.8; line(wp, eo(pr(b, 9, 2.5)), LAV, 2); ctx.restore();
    const gap = portrait ? 12 : U * 1.4, fw = (R.w - gap) / 2, fh = (R.h - gap) / 2 - (portrait ? 22 : U * 2.4);
    GAMES.forEach(([k, name, st], i) => {
      const t = pr(b, st, 0.35); if (t <= 0) return;
      const x = R.x + (i % 2) * (fw + gap), y = R.y + Math.floor(i / 2) * (fh + gap + (portrait ? 22 : U * 2.4));
      const rot = (i % 2 ? 1 : -1) * 0.018 * (1 - eo(t)) * 6;
      ctx.save(); ctx.translate(x + fw / 2, y + fh / 2); ctx.rotate(rot); ctx.scale(lerp(1.25, 1, eo(t)), lerp(1.25, 1, eo(t))); ctx.globalAlpha = cl(t * 3);
      ctx.fillStyle = LAV2; ctx.fillRect(-fw / 2 + 4, -fh / 2 + 4, fw, fh);
      drawImg(IMG[k], -fw / 2, -fh / 2, fw, fh, k === 'dr');
      ctx.strokeStyle = '#3e3e44'; ctx.lineWidth = 1; ctx.strokeRect(-fw / 2 + 0.5, -fh / 2 + 0.5, fw - 1, fh - 1);
      ctx.restore();
      text(name, x, y + fh + (portrait ? 16 : U * 1.6), portrait ? 12 : Math.max(12, U * 0.95), { fam: MONO, c: INK, alpha: pr(b, st + 0.15, 0.3) });
    });
    caption('실제 게임 화면, 테스트 데이터로 실행.', b, 9.4, INK3);
    hud(b, INK3, '03', '게임', 1);
    wipe(b, 9, PAPER);
  }

  /* plate 04: OneStop, a team operations calendar; demo screens run locally with fake data */
  const OSK = [['일정', '촬영·점검·교육·정비·대여'], ['배정', '사람·외부 조종사·기체·차량'], ['정산', '매칭 파일럿']], OST = [12.7, 13.05, 13.4];
  function s6(b) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    const m = Math.max(14, U * 1.6) + 22;
    const tp = portrait ? Math.min(W * 0.15, 62) : Math.min(U * 7.6, H * 0.13);
    const ty = portrait ? H * 0.15 : H * 0.3;
    riso('OneStop', m, ty, fitPx('OneStop', portrait ? W * 0.62 : W * 0.3, tp), DARK, LAV, { w: 800, alpha: pr(b, 12.05, 0.3) });
    const gp = portrait ? 13 : Math.max(13, U * 1.05);
    text(typed('nalidaplan, 2026년 9–12월', pr(b, 12.2, 0.8)), m, ty + (portrait ? 26 : tp * 0.62), gp, { fam: MONO, c: '#3e3e44' });
    /* desktop and phone screens */
    const ar = 1100 / 675, par = 390 / 844;
    const R = portrait ? { x: m, y: H * 0.25 } : { x: W * 0.43, y: H * 0.14 };
    R.w = portrait ? W - m * 2 : W * 0.48; R.h = R.w / ar;
    const ph = portrait ? H * 0.3 : R.h * 0.86, pw = ph * par;
    const P2 = portrait ? { x: W - m - pw + 6, y: R.y + R.h - 34 } : { x: R.x + R.w - pw * 0.55, y: R.y + R.h * 0.4 };
    /* the line comes in from the left and runs under the screens */
    const lp = []; for (let i = 0; i <= 40; i++) { const u = i / 40; lp.push([lerp(-20, W + 20, u), (portrait ? R.y + R.h * 0.5 : R.y + R.h * 0.62) + Math.sin(u * Math.PI * 2.2 + 0.4) * (portrait ? 26 : H * 0.06)]); }
    ctx.save(); ctx.globalAlpha = 0.85; line(lp, eo(pr(b, 12, 2.2)), LAV2, 2); ctx.restore();
    [['os', R.x, R.y, R.w, R.h, 12.35, -1], ['osp', P2.x, P2.y, pw, ph, 12.9, 1]].forEach(([k, x, y, w, h, st, sg]) => {
      const t = pr(b, st, 0.35); if (t <= 0) return;
      ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(sg * 0.1 * (1 - eo(t))); const sc = lerp(1.2, 1, eo(t)); ctx.scale(sc, sc); ctx.globalAlpha = cl(t * 3);
      ctx.fillStyle = LAV2; ctx.fillRect(-w / 2 + 5, -h / 2 + 5, w, h);
      if (k === 'osp') { ctx.save(); rrect(-w / 2, -h / 2, w, h, 10); ctx.clip(); drawImg(IMG[k], -w / 2, -h / 2, w, h); ctx.restore(); rrect(-w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1, 10); ctx.strokeStyle = DARK; ctx.lineWidth = 1; ctx.stroke(); }
      else { drawImg(IMG[k], -w / 2, -h / 2, w, h); ctx.strokeStyle = DARK; ctx.lineWidth = 1; ctx.strokeRect(-w / 2 + 0.5, -h / 2 + 0.5, w - 1, h - 1); }
      ctx.restore();
    });
    /* what it does, stamped on the beat */
    const kp = portrait ? 11 : Math.max(12, U * 0.95), vp = portrait ? 13 : Math.max(14, U * 1.15);
    const ky = portrait ? R.y + R.h + 34 : ty + tp * 0.62 + gp * 3.2, step = portrait ? vp * 3.1 : vp * 2.7;
    OSK.forEach(([k, v], i) => {
      const a = bo(pr(b, OST[i], 0.3)); if (a <= 0) return;
      const y = ky + i * step;
      dot(m + 4, y - vp * 0.35, 4, i === 2 ? WARM : LAV2, cl(a));
      text(k, m + 16, y, kp, { fam: MONO, c: LAV2, alpha: cl(a) });
      if (portrait) text(v, m + 16, y + vp * 1.35, vp, { w: 600, c: DARK, alpha: cl(a) });
      else { ctx.font = font(kp, 400, MONO); text(v, m + 16 + ctx.measureText(k).width + 12, y, vp, { w: 600, c: DARK, alpha: cl(a) }); }
    });
    caption('가짜 데이터로 실행한 로컬 데모 화면. 무의존 Node 22+ 서버, 휴대폰은 PWA와 안드로이드 앱.', b, 12.4, '#3e3e44');
    hud(b, '#62666d', '04', 'OneStop', 1);
    wipe(b, 12, NIGHT);
  }

  /* plate 05: feeds converge into versioned storage */
  const FEEDS = ['항공고시보 (NOTAM)', '기상 실황과 예보', '일출·일몰'];
  function s4(b) {
    ctx.fillStyle = LAV2; ctx.fillRect(0, 0, W, H);
    const m = Math.max(14, U * 1.6) + 22;
    const tp = portrait ? Math.min(W * 0.13, 56) : Math.min(U * 6.4, H * 0.11);
    const ty = portrait ? H * 0.2 : H * 0.3;
    ['데이터 수집', '파이프라인'].forEach((s, i) => riso(s, m, ty + i * tp * 1.08, fitPx(s, portrait ? W - m * 2 : W * 0.34, tp), INK, DARK, { w: 800, alpha: pr(b, 12.05, 0.3) }));
    const R = portrait ? { x: m, y: H * 0.44, w: W - m * 2, h: H * 0.26 } : { x: W * 0.46, y: H * 0.18, w: W * 0.46, h: H * 0.46 };
    const box = portrait ? { x: R.x + R.w * 0.56, y: R.y + R.h * 0.18, w: R.w * 0.44, h: R.h * 0.64 } : { x: R.x + R.w * 0.66, y: R.y + R.h * 0.2, w: R.w * 0.34, h: R.h * 0.6 };
    const fp = portrait ? 11 : Math.max(12, U * 0.95);
    FEEDS.forEach((f, i) => {
      const y0 = R.y + R.h * (0.12 + i * 0.38), x0 = R.x;
      const a = pr(b, 12.1 + i * 0.25, 0.3); if (a <= 0) return;
      text(f, x0, y0 - 10, fp, { fam: MONO, c: INK, alpha: a });
      const pts = []; for (let j = 0; j <= 24; j++) { const u = j / 24; pts.push([lerp(x0, box.x, u), lerp(y0, box.y + box.h / 2, eo(u) ** 1.5)]); }
      ctx.save(); ctx.globalAlpha = 0.9; line(pts, eo(pr(b, 12.15 + i * 0.25, 0.6)), INK, 1.5); ctx.restore();
      for (let q = 0; q < 3; q++) { /* packets on the beat */
        const u = ((b - 12.4 - i * 0.2) * 1 + q / 3) % 1; if (b < 12.6 + i * 0.25 || u < 0) continue;
        const n = Math.floor(u * 24), p0 = pts[n], p1 = pts[Math.min(24, n + 1)], f2 = u * 24 - n;
        ctx.fillStyle = DARK; ctx.fillRect(lerp(p0[0], p1[0], f2) - 3, lerp(p0[1], p1[1], f2) - 3, 6, 6);
      }
    });
    /* versioned records stack up: raw and parsed */
    const ba = pr(b, 12.5, 0.3);
    if (ba > 0) {
      for (let v = 0; v < 3; v++) {
        const k = bo(pr(b, 12.8 + v * 0.4, 0.3)); if (k <= 0) continue;
        const o = (2 - v) * 8;
        ctx.save(); ctx.globalAlpha = ba; ctx.translate(box.x + o, box.y - o + box.h * (1 - k) * 0.2);
        ctx.fillStyle = v === 2 ? INK : '#cfd3f4'; ctx.strokeStyle = DARK; ctx.lineWidth = 1;
        rrect(0, 0, box.w - 16, box.h, 8); ctx.fill(); ctx.stroke();
        if (v === 2) {
          text('원본', 14, box.h * 0.32, fp, { fam: MONO, c: DARK });
          ctx.strokeStyle = 'rgba(1,1,2,.3)'; ctx.beginPath(); ctx.moveTo(14, box.h * 0.5); ctx.lineTo(box.w - 30, box.h * 0.5); ctx.stroke();
          text('파싱 결과', 14, box.h * 0.75, fp, { fam: MONO, c: DARK });
        }
        ctx.restore();
      }
    }
    caption('수집기 4종. 원본과 파싱 결과를 버전으로 저장. 비공개 저장소, 도식.', b, 12.3, INK);
    hud(b, INK, '05', '데이터 수집', 1);
    wipe(b, 12, PAPER);
  }

  /* outro: the line becomes a timeline, then the page's own hairline */
  const BEADS = [['2023.02', '정보통신공학과 졸업'], ['2024.02', '웹 UI 솔루션 회사, 기술지원'], ['2025.03', '드론 서비스 회사, 솔루션개발'], ['2026', '웹 서비스, 게임, 데이터 수집']], BT = [14.3, 14.8, 15.3, 15.8];
  const ss = x => x * x * (3 - 2 * x); /* smoothstep, for the slow fade */
  const HOLD = 17.6, FADE = 4; /* hold ~1s after the last bead, then a 2.5s fade */
  function s5(b) {
    const fade = 1 - pr(b, 21.4, 1.4);
    ctx.save(); ctx.globalAlpha = fade; ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, W, H); ctx.restore();
    const out = eo(pr(b, 21.2, 1.4));
    const hdr = document.querySelector('header.top'), hy = hdr ? hdr.getBoundingClientRect().bottom - 0.5 : 56;
    const cy = lerp(portrait ? H * 0.5 : H * 0.52, hy, out);
    const ca = 1 - ss(pr(b, HOLD, FADE));
    const ci = i => 1 - ss(pr(b, HOLD + i * 0.35, FADE - 1.05)); /* each line lets go a little after the one before */
    ctx.save(); ctx.globalAlpha = lerp(1, 0.6, out) * (portrait ? 1 : lerp(0.35, 1, Math.max(ca, out))); ctx.strokeStyle = out > 0.95 ? LINE : LAV; ctx.lineWidth = lerp(2, 1, out);
    const half = (portrait ? eo(pr(b, 21, 0.4)) : eo(pr(b, 14, 0.4))) * W / 2; ctx.beginPath(); ctx.moveTo(W / 2 - half, cy); ctx.lineTo(W / 2 + half, cy); ctx.stroke(); ctx.restore();
    if (portrait) {
      const x = 44, top = H * 0.2, step = H * 0.16;
      ctx.save(); ctx.globalAlpha = ca * pr(b, 14, 0.3); ctx.strokeStyle = LAV; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, top - 30); ctx.lineTo(x, top + step * 3 + 30); ctx.stroke(); ctx.restore();
      BEADS.forEach(([y, l], i) => { const k = bo(pr(b, BT[i], 0.3)); if (k <= 0) return; const yy = top + step * i, a = ci(i);
        dot(x, yy, 7 * k, i === 3 ? WARM : LAV, a);
        text(y, x + 24, yy + 2, 26, { w: 700, c: INK, alpha: a * cl(k) }); text(l, x + 24, yy + 26, 12, { fam: MONO, c: INK3, alpha: a * cl(k) }); });
    } else {
      BEADS.forEach(([y, l], i) => { const k = bo(pr(b, BT[i], 0.3)); if (k <= 0) return; const x = W * (0.14 + i * 0.24), a = ci(i);
        dot(x, cy, 8 * k, i === 3 ? WARM : LAV, a);
        text(y, x, cy - 26, Math.max(22, U * 2.6), { w: 700, c: INK, a: 'center', alpha: a * cl(k) });
        text(l, x, cy + 36, Math.max(12, U * 0.95), { fam: MONO, c: INK3, a: 'center', alpha: a * cl(k) }); });
    }
    hud(b, INK3, 0, '', ca);
    wipe(b, 14, LAV2);
  }

  const SCENES = [[0, s0], [3, s1], [6, s2], [9, s3], [12, s4], [14, s5]];
  function frame(b) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (b < 4) s0(b);
    else { const v = b - 1;
      if (v >= 12 && v < 15) s6(v); /* OneStop plate, then the rest shifts by three beats */
      else { const w = v >= 15 ? v - 3 : v; let fn = s1; for (const [s, f] of SCENES) if (w >= s) fn = f; fn(w); } }
    if (b < 25.5) { /* grain */
      if (!grainPat) grainPat = ctx.createPattern(grain, 'repeat');
      ctx.save(); ctx.globalAlpha = 0.05; ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = grainPat;
      ctx.translate((b * 97) % 160, (b * 61) % 160); ctx.fillRect(-160, -160, W + 320, H + 320); ctx.restore();
    }
  }

  /* ---------- clock, skip, hand-over to Home ---------- */
  let t0 = 0, running = false, done = false;
  const beat = () => (performance.now() - t0) / 1000 / SPB;
  function finish() {
    if (done) return; done = true; running = false;
    root.classList.add('out'); html.classList.remove('intro-on');
    behind.forEach(e => { e.inert = false; });
    removeEventListener('wheel', onWheel); removeEventListener('keydown', onKey); removeEventListener('touchstart', onTs); removeEventListener('touchmove', onTm);
    setTimeout(() => { ro.disconnect(); root.remove(); }, 650);
  }
  skipBtn.addEventListener('click', finish);
  const onWheel = e => { if (Math.abs(e.deltaY) > 2) finish(); };
  const onKey = e => { if (e.key === 'Tab' || e.key === 'Shift') return; if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('#intro button')) return; finish(); };
  let ty0 = 0; const onTs = e => { ty0 = e.touches[0].clientY; };
  const onTm = e => { if (Math.abs(e.touches[0].clientY - ty0) > 12) finish(); };
  addEventListener('wheel', onWheel, { passive: true }); addEventListener('keydown', onKey);
  addEventListener('touchstart', onTs, { passive: true }); addEventListener('touchmove', onTm, { passive: true });

  function tick() {
    if (!running) return;
    const b = beat();
    if (b >= END) { frame(END - 0.001); finish(); return; }
    frame(b);
    requestAnimationFrame(tick);
  }
  /* make sure the glyphs the canvas needs are loaded before the clock starts */
  const loads = [];
  document.fonts.forEach(f => { if (/Pretendard|JetBrains|Hahmlet/.test(f.family)) loads.push(f.load().catch(() => {})); });
  Promise.race([Promise.all(loads), new Promise(r => setTimeout(r, 1500))]).then(() => {
    if (done) return;
    t0 = performance.now(); running = true; root.style.background = 'transparent';
    requestAnimationFrame(tick);
  });
}
}
