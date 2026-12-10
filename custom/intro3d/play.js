/* 첫 화면 3D 장면 (custom/index.html) — 시안 _mockup/intro3d.html(3판, 2026-12-10 F12 구름, 끝 처리 A)을 메인 페이지로 옮긴 것.
   계획·잰 값: 비공개 레포 local/signature-3d-plan.md. 3D 세계는 world.js(three.js 0.170 + 장면, 소스 anidoodle-art/src/hosts/intro3d.ts, 라이선스 LICENSE-three.txt).
   장면 0: 오른쪽 칸(#sig) 안에서 3D 편집 화면이 돎. 칸 전체가 ▶ 버튼.
   클릭 → 칸으로 잘라 보이던 세계가 창 전체로 펼쳐지고, 빛 공이 이름 카드·바닥에 튀다가 세계 깊이로 날아가 바다에 떨어짐
   → 떨어진 곳에서 그림체로 바뀜 → 카메라가 살짝 물러남 → 끝(A: 그 구도 그대로, "↺ 다시 보기"). 바다·구름은 멈추지 않음.
   브라우저를 켤 때마다 한 번(쿠키 pf_intro3d, 만료 없음). ?once=0 언제나 처음부터, ?still=1 처음부터 끝 장면, ?slow=1 정지 그림 강제.
   이 파일은 페이지 글이 그려진 뒤 custom/index.html이 불러옴(그동안 칸에는 still-0.jpg).
   잡는 요소: header(머리 막대) · #sig(칸) · #sigbtn · .hero-id·.proof·.timeline(충돌체. .timeline 아랫면에서 세계가 사라짐) */
(async () => {
  await document.fonts.ready; // 글꼴이 들어온 뒤의 카드 위치로 잼
  const q = new URLSearchParams(location.search);
  const END = 'A';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let slow = null; // 느린 컴퓨터로 판정되면 { why, ms }: 움직이지 않고 끝 장면을 한 장만 그림
  const once = q.get('once') !== '0', seen = document.cookie.split('; ').includes('pf_intro3d=1');
  const cv = document.getElementById('w3d'), sig = document.getElementById('sig'), btn = document.getElementById('sigbtn');
  const tb = document.getElementById('tb'), hud = document.getElementById('hud'), cols = document.getElementById('cols'), skipBtn = document.getElementById('skip');
  if (!cv || !sig || !window.PF3D) return;
  const { Vector3 } = PF3D;
  let W3;
  try { W3 = PF3D.create(cv); } catch (e) { sig.classList.add('nogl'); console.warn('[intro3d] WebGL 없음 — 정지 그림', e); return; } // WebGL이 없으면 칸은 정지 그림 그대로(S11)

  // ── 잼 ───────────────────────────────────────────────────────────
  let L;
  const fadeAt = () => { const e = document.querySelector('.timeline'); return e ? e.getBoundingClientRect().bottom + scrollY : Infinity; }; // '만든 순서' 카드 아랫면
  const measure = () => {
    const R = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height, el }; };
    const cell = R(sig);
    // 캔버스 높이는 창 높이. 좁은 화면에서 칸이 창 아래로 내려가면 칸 아래까지 늘림
    const W = document.documentElement.clientWidth, H = Math.max(innerHeight, Math.ceil(cell.y + cell.h + 40)), dpr = Math.min(devicePixelRatio || 1, 1.25);
    cv.style.height = H + 'px';
    W3.resize(W, H, dpr, cell);
    const headerH = document.querySelector('header').getBoundingClientRect().bottom + scrollY;
    const colliders = [document.querySelector('.hero-id'), ...document.querySelectorAll('.proof'), document.querySelector('.timeline')].filter(Boolean).map(R).filter(r => r.y < H);
    // 바닥: 증거 카드 줄 윗면(카드 사이 틈으로 공이 빠지지 않게 판 하나)
    const proofs = [...document.querySelectorAll('.proof')].map(e => e.getBoundingClientRect().top + scrollY);
    const floorY = proofs.length ? Math.min(...proofs) : cell.y + cell.h + 14;
    // 폭은 첫 화면 줄(이름 카드 + 칸) 전체: 좁은 화면에서 공이 칸 왼쪽 끝 밖으로 굴러도 받침(칸 폭만이면 빠져서 끝없이 떨어졌음)
    const row = R(sig.parentElement), floor = { x: row.x, y: floorY, w: row.w, h: 4, floor: true };
    const game = W3.gamePose(0.6, 0), gameEnd = W3.gamePose(0.6, 7);
    W3.setCam(game);
    const D = 22, ballPx = 5, ballR = ballPx * D / W3.focal(); W3.setBallRadius(ballR);
    const start = [cell.x + cell.w * 0.74, cell.y + cell.h * 0.3];
    const B0 = W3.atDepth(start[0], start[1], D);
    W3.place(B0, game);
    // 2D 물리(카메라 앞 평면): 원 대 사각형, 중력, 반발, 1/120초 고정 간격
    const g = 2600, e = 0.58, rad = ballPx, dt = 1 / 120;
    let p = [...start], v = [-520, -120]; const trail = [], hits = [];
    for (let i = 0; i < 4 * 120; i++) {
      v[1] += g * dt; p = [p[0] + v[0] * dt, p[1] + v[1] * dt];
      for (const b of [...colliders, floor]) {
        const cx = Math.max(b.x, Math.min(p[0], b.x + b.w)), cy = Math.max(b.y, Math.min(p[1], b.y + b.h));
        const dx = p[0] - cx, dy = p[1] - cy, d = Math.hypot(dx, dy);
        let nx, ny;
        if (d > 0 && d < rad) { nx = dx / d; ny = dy / d; p = [cx + nx * rad, cy + ny * rad]; }
        else if (d === 0) { // 한 단계에 반지름보다 많이 움직여 중심이 상자 안에 들어옴: 가장 얕은 면으로 밀어냄
          // 바닥(두께 4px)은 언제나 위로: 빨리 떨어진 공이 바닥 아래쪽 면으로 밀려 빠지던 것(휴대폰 폭에서 찾음)
          const o = b.floor ? [0, 0, -1] : [[p[0] - b.x, -1, 0], [b.x + b.w - p[0], 1, 0], [p[1] - b.y, 0, -1], [b.y + b.h - p[1], 0, 1]].sort((a, c) => a[0] - c[0])[0];
          nx = o[1]; ny = o[2]; p = nx ? [nx < 0 ? b.x - rad : b.x + b.w + rad, p[1]] : [p[0], ny < 0 ? b.y - rad : b.y + b.h + rad];
        } else continue;
        { const vn = v[0] * nx + v[1] * ny;
          if (vn < 0) { v = [(v[0] - (1 + e) * vn * nx) * 0.985, (v[1] - (1 + e) * vn * ny) * 0.985]; if (-vn > 60) hits.push({ i, b, p: [...p] }); } }
      }
      if (p[1] < headerH + rad) { p[1] = headerH + rad; v[1] = -v[1] * e; }
      if (p[0] < rad || p[0] > W - rad) { v[0] = -v[0] * e; p[0] = Math.max(rad, Math.min(W - rad, p[0])); }
      trail.push([...p]);
      if (hits.length >= 2 && hits[hits.length - 1].i === i && Math.abs(p[1] - (floorY - rad)) < 2) break; // 두 번째 이후 바닥에 닿은 순간: 여기서 세계 깊이로 튀어 나감
    }
    const iL = trail.length - 1, launchScreen = trail[iL];
    // 깊이로 날아가는 3D 포물선: 중력만. 목표점(예전 칸 안의 바다 한 점)에 닿도록 처음 속도를 계산
    const p0 = W3.atDepth(launchScreen[0], launchScreen[1], D), P = W3.onSea(cell.x + cell.w * 0.4, cell.y + cell.h * 0.82);
    const T = 0.95, G = new Vector3(0, -22, 0), v0 = P.clone().sub(p0).addScaledVector(G, -0.5 * T * T).divideScalar(T);
    W3.setImpact(P);
    const t2d = iL / 120, tLaunch = 0.9 + t2d, tLand = tLaunch + T, tPaint = 2.0, tEnd = tLand + 2.8;
    return { W, H, dpr, cell, colliders, floor, game, gameEnd, D, B0, trail, hits, p0, P, v0, G, T, tLaunch, tLand, tPaint, tEnd };
  };
  // 세계는 '만든 순서' 카드 바로 아래에서 페이지 색으로 사라짐(글이 밝은 바다 위에 놓이지 않게, 시안 S1)
  const setFade = () => { const t = fadeAt(), m = `linear-gradient(#000 ${t - 30}px, transparent ${t + 70}px)`; cv.style.maskImage = cv.style.webkitMaskImage = m; };
  L = measure(); setFade();

  // ── 충돌체 상자(카드 바깥 4.5px의 얇은 선, 글자를 덮지 않음) ─────────────────
  let boxes = [];
  const makeBoxes = () => { cols.textContent = ''; boxes = [...L.colliders, L.floor].map(b => { const d = document.createElement('div'); d.className = 'col' + (b.floor ? ' floor' : ''); Object.assign(d.style, { left: b.x - 4.5 + 'px', top: b.y - 4.5 + 'px', width: b.w + 9 + 'px', height: b.h + 9 + 'px' }); cols.appendChild(d); return { b, d }; }); };
  makeBoxes();

  // ── 시간에 따른 상태 ─────────────────────────────────────────────────
  const ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
  const lin = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const lerpPose = (a, b, u) => ({ pos: a.pos.clone().lerp(b.pos, u), quat: a.quat.clone().slerp(b.quat, u) });
  let orbitT = 0;                                                  // 편집 카메라가 돈 시간(12초 뒤 멈춤, 포인터를 올리면 다시)
  const editorPose = () => W3.orbitPose(L.B0, 0.5 - Math.sin(orbitT * 0.26) * 0.7, 0.16, 24); // 대상(받침 위 빛 공) 둘레를 좌우로 천천히
  const RMAX = W3.RMAX;
  const paintR = t => { const u = lin(t, L.tLand, L.tLand + L.tPaint); return u <= 0 ? 0 : RMAX * (Math.exp(5 * u) - 1) / (Math.exp(5) - 1); };
  // 클릭 뒤 tc초의 장면(tc < 0 = 클릭 전)
  const state = (tc, world) => {
    if (tc < 0) return { world, cam: editorPose(), R: 0, ball: L.B0.clone().setY(L.B0.y + Math.sin(world * 1.6) * 0.03), editor: 1 };
    const u = ease(lin(tc, 0, 0.9));
    let cam = u < 1 ? lerpPose(editorPose(), L.game, u) : L.game;
    if (tc > L.tLand + 1.6) cam = lerpPose(L.game, L.gameEnd, ease(lin(tc, L.tLand + 1.6, L.tEnd)));
    if (tc >= L.tEnd) { cam = lerpPose(L.game, L.gameEnd, 1); cam.pos.y += Math.sin(world * 0.4) * 0.18; cam.pos.x += Math.sin(world * 0.23) * 0.25; } // 물 위에 떠 있는 듯 아주 작게
    let ball = null;
    if (tc < 0.9) ball = L.B0.clone();
    else if (tc < L.tLaunch) { const i = Math.min(L.trail.length - 1, Math.floor((tc - 0.9) * 120)), s = L.trail[i]; W3.setCam(L.game); ball = W3.atDepth(s[0], s[1], L.D); }
    else if (tc < L.tLand) { const k = tc - L.tLaunch; ball = L.p0.clone().addScaledVector(L.v0, k).addScaledVector(L.G, 0.5 * k * k); }
    return { world, cam, R: paintR(tc), ball, ballGlow: 1, spark: 0, editor: 1 - lin(tc, 0.1, 0.8) };
  };

  // ── 화면 밖 장치(도구 띠·숫자·충돌체·칸 모양 자르기) ───────────────────────
  const clip = u => { // u: 0 = 칸 모양, 1 = 창 전체
    const c = L.cell, top = c.y * (1 - u), left = c.x * (1 - u), right = (L.W - c.x - c.w) * (1 - u), bottom = (L.H - c.y - c.h) * (1 - u);
    cv.style.clipPath = u >= 1 ? 'none' : `inset(${top}px ${right}px ${bottom}px ${left}px round ${16 * (1 - u)}px)`;
  };
  const intervals = []; let lastNow = 0;
  // GPU가 한 프레임에 실제로 쓴 시간(타이머 쿼리). 느린지 판단은 이 값으로(rAF 간격은 창이 뒤로 가면 브라우저가 늦춤)
  const gpuT = (() => {
    const gl = W3.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!ext) return null;
    const pend = [], done = [];
    return {
      begin() { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); return q; },
      end(q) { gl.endQuery(ext.TIME_ELAPSED_EXT); pend.push(q); },
      poll() {
        while (pend.length && gl.getQueryParameter(pend[0], gl.QUERY_RESULT_AVAILABLE)) {
          const q = pend.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) done.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q);
        }
        if (done.length > 60) done.splice(0, done.length - 60); return done;
      },
    };
  })();
  const ui = (tc) => {
    const fps = intervals.length ? 1000 / (intervals.slice(-30).reduce((a, b) => a + b, 0) / Math.min(30, intervals.length)) : NaN, inf = W3.info();
    const show = tc < 0 ? 1 : 1 - lin(tc, L.tLand, L.tLand + 0.4);
    tb.style.opacity = hud.style.opacity = show;
    tb.querySelector('.play').classList.toggle('on', tc >= 0);
    const ti = Math.floor((tc - 0.9) * 120);
    hud.textContent = `fps  ${isNaN(fps) ? '—' : fps.toFixed(0)}\ndraw calls  ${inf.calls}\ntris  ${(inf.tris / 1000).toFixed(0)}k` + (tc >= 0.9 ? `\ncolliders  ${boxes.length}\nhits  ${L.hits.filter(h => h.i <= ti).length}` : '');
    boxes.forEach(({ b, d }, i) => {
      const on = tc < 0.9 ? 0 : lin(tc, 0.9 + i * 0.05, 1.0 + i * 0.05) * (1 - lin(tc, L.tLaunch + 0.3, L.tLaunch + 0.7));
      const hit = L.hits.some(h => h.b === b && ti >= h.i && ti < h.i + 30);
      d.style.opacity = on; d.classList.toggle('hit', hit);
    });
  };

  // ── 재생 ──────────────────────────────────────────────────────────
  const t0 = performance.now(); let clickAt = null, ended = false, hovering = false, raf = 0, visible = true, lastOrbitNow = 0;
  const worldT = now => (now - t0) / 1000;
  const render = (now, tc) => {
    if (lastNow) intervals.push(now - lastNow); lastNow = now;
    if (tc < 0) { const dtO = lastOrbitNow ? (now - lastOrbitNow) / 1000 : 0; if (worldT(now) < 12 || hovering) orbitT += dtO; lastOrbitNow = now; }
    const gq = gpuT && gpuT.begin(); W3.frame(state(tc, worldT(now))); if (gq) gpuT.end(gq);
    ui(tc);
    if (!sig.classList.contains('live')) sig.classList.add('live'); // 첫 프레임을 그린 뒤 정지 그림을 걷음
  };
  const loop = now => {
    const tc = clickAt == null ? -1 : (now - clickAt) / 1000;
    if (clickAt != null && tc < 0.9) clip(ease(lin(tc, 0, 0.9))); else if (clickAt != null) clip(1);
    // 클릭 전에는 칸 사각형만 그림(나머지는 칸 모양으로 잘려 안 보임)
    const r = W3.renderer;
    if (clickAt == null) { const c = L.cell; r.setScissorTest(true); r.setScissor(c.x, L.H - c.y - c.h, c.w, c.h); } else r.setScissorTest(false);
    render(now, tc);
    // 최근 30프레임 GPU 시간 중앙값이 25ms를 넘으면 정지 그림. 10ms를 넘으면 먼저 구름 표본 해상도를 0.75 → 0.5로
    // 타이머가 없는 브라우저만 rAF 간격(45ms)으로 보되, 창에 초점이 있을 때만
    if (gpuT) { const g = gpuT.poll(); if (g.length >= 30) { const w = g.slice(-30).sort((a, b) => a - b)[15]; PFIntro.gpuMs = +w.toFixed(2);
      if (w > 25 && W3.cloudScale <= 0.5) { goSlow('gpu', w); return; }
      if (w > 10 && W3.cloudScale > 0.5) { W3.setCloudScale(0.5); PFIntro.lowered = { ms: +w.toFixed(1) }; g.length = 0; } } }
    else if (document.hasFocus() && intervals.length >= 40) { const w = intervals.slice(-30).sort((a, b) => a - b)[15]; if (w > 45) { goSlow('fps', w); return; } }
    if (clickAt != null && !ended && tc >= L.tEnd) finish('end');
    raf = visible ? requestAnimationFrame(loop) : 0;
  };

  const finish = why => {
    if (ended) return; ended = true;
    if (clickAt == null) clickAt = performance.now();
    clickAt = Math.min(clickAt, performance.now() - L.tEnd * 1000); // 끝 장면 시각으로 옮김
    clip(1); sig.classList.add('playing', 'open', 'end-' + END); skipBtn.hidden = true; tb.style.opacity = hud.style.opacity = 0; boxes.forEach(({ d }) => d.style.opacity = 0);
    document.documentElement.dataset.intro = 'done';
    PFIntro.finished = { why };
    if (once) document.cookie = 'pf_intro3d=1; path=/; SameSite=Lax';
    if (reduce || slow) { W3.renderer.setScissorTest(false); W3.settle(state(L.tEnd, 0)); sig.classList.add('live'); }
  };
  // 느린 컴퓨터: 루프를 멈추고 끝 장면을 한 장 그려 둠. 다시 보기 단추도 숨김
  const goSlow = (why, ms) => {
    slow = { why, ms: +ms.toFixed(1) }; cancelAnimationFrame(raf); raf = 0; sig.classList.add('still');
    if (!ended) finish('slow'); else { W3.renderer.setScissorTest(false); W3.settle(state(L.tEnd, 0)); }
  };
  const start = () => {
    if (clickAt != null) { if (ended && !slow) { document.cookie = 'pf_intro3d=; path=/; max-age=0'; location.reload(); } return; } // "↺ 다시 보기"
    clickAt = performance.now(); sig.classList.add('playing'); skipBtn.hidden = false;
    if (reduce) finish('reduced-motion');
  };
  btn.addEventListener('click', start);
  btn.addEventListener('pointerenter', () => { hovering = true; }); btn.addEventListener('pointerleave', () => { hovering = false; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && clickAt != null) finish('esc'); });
  skipBtn.addEventListener('click', () => finish('button'));
  // 첫 화면이 안 보이거나 탭이 숨으면 멈춤(배터리를 아낌)
  new IntersectionObserver(es => { visible = es[0].isIntersecting && !document.hidden; if (visible && !raf && !reduce && !slow) raf = requestAnimationFrame(loop); }).observe(cv);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible && !raf && !reduce && !slow) raf = requestAnimationFrame(loop); });
  // 창 크기가 바뀌면(그림이 늦게 들어와 카드가 밀린 경우도) 다시 잼
  const remeasure = () => { L = measure(); setFade(); makeBoxes(); if (reduce || slow) W3.settle(state(clickAt == null ? -1 : L.tEnd, 0)); };
  addEventListener('resize', () => { clearTimeout(PFIntro._rz); PFIntro._rz = setTimeout(remeasure, 200); });
  if ('ResizeObserver' in window) { let first = true; new ResizeObserver(() => { if (first) { first = false; return; } if (clickAt != null && !ended) return; clearTimeout(PFIntro._rz); PFIntro._rz = setTimeout(remeasure, 200); }).observe(sig); }

  window.PFIntro = {
    get L() { return L; }, END,
    report() { const s = [...intervals].sort((a, b) => a - b), m = s[Math.floor(s.length / 2)];
      return { W: L.W, H: L.H, end: END, frames: intervals.length, dropped: intervals.filter(v => v > m * 1.5).length, intervalMax: intervals.length ? +Math.max(...intervals).toFixed(1) : null, median: m ? +m.toFixed(2) : null,
        hits: L.hits.length, tLaunch: +L.tLaunch.toFixed(2), tLand: +L.tLand.toFixed(2), tEnd: +L.tEnd.toFixed(2), info: W3.info(), finished: PFIntro.finished || null, slow, probeMs: PFIntro.probeMs, gpuMs: PFIntro.gpuMs }; },
    // 검사용: 클릭 뒤 tc초, 세계 시각 world초의 화면을 그리고 해시(한 번 읽음)
    shot(tc, world) { cancelAnimationFrame(raf); raf = 0; visible = false; W3.renderer.setScissorTest(false); clip(tc < 0 ? 0 : tc >= 0.9 ? 1 : ease(lin(tc, 0, 0.9))); W3.settle(state(tc, world)); ui(tc); sig.classList.add('live'); return W3.hash(); },
    resume() { if (slow) return; visible = true; raf = requestAnimationFrame(loop); },
  };

  W3.setCam(editorPose()); W3.compile(); // 셰이더를 미리 컴파일(첫 프레임이 밀리지 않게)
  clip(0);
  if (reduce || (once && seen) || q.get('still') === '1') { clickAt = performance.now(); finish(reduce ? 'reduced-motion' : 'seen'); }
  // 시작 전 점검: 끝 장면을 창 전체로 한 번 그려 걸린 시간을 잼(첫 번은 준비가 섞여 버리고 두 번째를 씀). 40ms를 넘으면 정지 그림
  if (!reduce && !ended) {
    const gl = W3.renderer.getContext(), px = new Uint8Array(4);
    const probe = () => { W3.resetHistory(); W3.renderer.setScissorTest(false); const t = performance.now(); W3.frame(state(L.tEnd, 0)); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t; };
    probe(); const ms = probe(); PFIntro.probeMs = +ms.toFixed(1);
    if (ms > 40 || q.get('slow') === '1') goSlow(q.get('slow') === '1' ? 'forced' : 'probe', ms);
  }
  if (reduce || slow) { W3.settle(state(clickAt == null ? -1 : L.tEnd, 0)); sig.classList.add('live'); } else raf = requestAnimationFrame(loop);
})();
