import {
  WebGLRenderer, Scene, PerspectiveCamera, Mesh, Group, PlaneGeometry, ShaderMaterial, ShadowMaterial,
  DirectionalLight, HemisphereLight, PMREMGenerator, CanvasTexture, Vector2, Vector4, VSMShadowMap, NoColorSpace, LinearFilter, RoomEnvironment,
} from './vendor/three.js';
import { builders, coin } from './objects.js';

const $ = (s) => document.querySelector(s);
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const links = [...document.querySelectorAll('#objects a')];
links.forEach((a) => { a.innerHTML = `<span>${a.textContent}</span>`; a.draggable = false; });

/* ── 화면 전환: 주소의 #이름이 곧 상태 ───────────────── */
let view = '';
function route(first) {
  const id = location.hash.slice(1), prev = view;
  view = builders[id] ? id : '';
  root.classList.toggle('open', !!view);
  for (const s of document.querySelectorAll('#detail section')) if (view || first) s.hidden = s.id !== view;
  for (const a of links) a.toggleAttribute('aria-current', a.hash === `#${view}` && !!view);
  $('#detail').scrollTop = 0;
  document.title = view && view !== 'about' ? `${$(`#${view} h2`).textContent}, 신한나` : '신한나';
  if (first) return;
  if (view) $(`#${view} h2`).focus({ preventScroll: true });
  else if (prev) links.find((a) => a.hash === `#${prev}`).focus({ preventScroll: true });
}
addEventListener('hashchange', () => route());
addEventListener('keydown', (e) => { if (e.key === 'Escape' && view) location.hash = ''; });
route(true);

/* ── 씬 ───────────────────────────────────────────── */
let gl;
try { gl = new WebGLRenderer({ canvas: $('#scene'), antialias: true, powerPreference: 'high-performance' }); }
catch { root.classList.add('nogl'); }
if (gl) start();

function start() {
  const TALL = 10, FOV = 25, DIST = TALL / 2 / Math.tan((FOV / 2) * Math.PI / 180), LIFT = 2;
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 1, 60);
  camera.position.z = DIST;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = VSMShadowMap;
  const pm = new PMREMGenerator(gl);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.34;
  scene.add(new HemisphereLight('#ffffff', '#C9DDF0', 0.95));
  const sun = new DirectionalLight('#fff3e2', 1.45);
  sun.position.set(-4.6, 6.6, 15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5; sun.shadow.blurSamples = 12; sun.shadow.bias = -0.0006;
  scene.add(sun);

  /* 수조: 픽셀 좌표의 둥근 사각형(uRect)을 안쪽으로 겹쳐 계단을 만든다.
     uRect 하나만 바꾸면 전체 화면 수조가 도크 바로 줄어든다. */
  const U = {
    uRect: { value: new Vector4() }, uRadius: { value: 30 }, uStep: { value: 40 }, uDpr: { value: 1 }, uTime: { value: 0 },
    uSize: { value: new Vector2() }, uTilt: { value: new Vector2() }, uText: { value: null }, uTextOn: { value: 1 },
    uRip: { value: Array.from({ length: 8 }, () => new Vector4(0, 0, -99, 0)) },
  };
  const basin = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    uniforms: U,
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      uniform vec4 uRect; uniform vec2 uSize,uTilt; uniform float uRadius,uStep,uDpr,uTime,uTextOn; uniform sampler2D uText; uniform vec4 uRip[8];
      float box(vec2 p,vec2 b,float r){r=min(r,min(b.x,b.y));vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
      void main(){
        vec2 p=vec2(gl_FragCoord.x/uDpr,uSize.y-gl_FragCoord.y/uDpr);        // 왼쪽 위가 원점인 px
        vec2 half_=uRect.zw*.5, c=uRect.xy+half_;
        float d0=box(p-c,half_,uRadius);
        vec2 L=normalize(vec2(.62,.78));                                      // 빛이 나아가는 방향
        // 테두리: 종이가 살짝 눌린 느낌
        vec3 paper=vec3(.965,.961,.941);
        float up=box(p-c+L*5.,half_,uRadius), dn=box(p-c-L*5.,half_,uRadius);
        vec3 col=paper;
        col=mix(col,vec3(.80,.84,.87),(1.-smoothstep(0.,13.,up))*.55);
        col=mix(col,vec3(1.),(1.-smoothstep(0.,9.,dn))*smoothstep(-3.,3.,up-dn)*.8);
        // 물결: 굴절로 좌표를 밀고, 마루에 빛을 더한다
        vec2 push=vec2(sin(p.y*.021+uTime*.9)+sin(p.x*.013-uTime*.6),cos(p.x*.019-uTime*.8)+sin(p.y*.015+uTime*.5))*1.1;
        float glint=0.;
        for(int i=0;i<8;i++){
          float t=uTime-uRip[i].z; if(t<0.||t>2.6) continue;
          vec2 v=p-uRip[i].xy; float r=length(v)+.001, x=r-t*210.;
          float a=exp(-x*x/900.)*uRip[i].w*pow(1.-t/2.6,1.6);
          float w=sin(x*.16); push+=v/r*w*a*7.; glint+=w*a*dot(v/r,-L);
        }
        vec2 q=p+push;
        // 계단
        vec3 pal[4]; pal[0]=vec3(.118,.471,.839); pal[1]=vec3(.165,.553,.914); pal[2]=vec3(.220,.639,1.); pal[3]=vec3(.36,.725,1.);
        vec3 water=pal[0]; float edge=0.;
        for(int i=0;i<4;i++){
          float k=float(i); vec2 o=c+uTilt*k, b=half_-uStep*k; if(min(b.x,b.y)<8.) break;
          float r=max(uRadius-uStep*k*.12,10.); vec2 s=i==0?p:q;
          float d=box(s-o,b,r); float in_=1.-smoothstep(-.8,.8,d);
          float sh=smoothstep(-16.,14.,box(s-o-L*(11.+k*1.5),b,r));           // 윗단이 드리우는 그늘
          float lit=smoothstep(4.5,1.,abs(d+2.))*smoothstep(.2,1.5,d-box(s-o-L*2.,b,r));
          vec3 tone=mix(pal[i],vec3(.07,.39,.75),sh*.62)+lit*.16;
          water=mix(water,tone,in_);
        }
        float glow=smoothstep(1.,.0,length((q-c-vec2(-.12,-.1)*uRect.zw)/(uRect.zw*.62)));
        water+=vec3(.05,.055,.03)*glow+glint*.16;
        water+=.012*sin(q.x*.012+q.y*.017+uTime*.5);
        // 바닥에 새긴 글
        float ink=texture2D(uText,vec2(q.x/uSize.x,1.-q.y/uSize.y)).a*uTextOn;
        water=mix(water,vec3(.016,.190,.40),ink*.94);
        col=mix(col,water,1.-smoothstep(-.8,.8,d0));
        gl_FragColor=vec4(col,1.);
      }`,
  }));
  const shade = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ color: '#0A4FA0', opacity: 0.27 }));
  shade.receiveShadow = true; shade.position.z = 0.01;
  scene.add(basin, shade);

  /* 글자는 화면 크기의 2D 캔버스에 그려 바닥 셰이더에서 읽는다 */
  const pad = document.createElement('canvas'), tex = new CanvasTexture(pad);
  tex.colorSpace = NoColorSpace; tex.minFilter = tex.magFilter = LinearFilter; tex.generateMipmaps = false;
  U.uText.value = tex;

  const things = links.map((el, i) => {
    const id = el.hash.slice(1), holder = new Group(), model = builders[id]();
    holder.add(model); scene.add(holder);
    const find = (n) => { const r = []; model.traverse((o) => o.name === n && r.push(o)); return r; };
    return { el, id, i, holder, model, rot: model.rotation.clone(), parts: { float: find('float'), sway: find('sway'), pan: find('pan'), nod: find('nod') },
      base: find('float').map((o) => o.position.y), x: 0, y: 0, vx: 0, vy: 0, s: 0, hover: 0, spin: 0, drag: null };
  });
  const marker = new Group(); coin(marker, 1); scene.add(marker);   // 도크에서 지금 보는 항목을 가리키는 동전
  let mx = 0, mark = 0;
  const coins = Array.from({ length: 7 }, () => { const g = new Group(); coin(g, 1); scene.add(g); return g; });

  /* 배치 (px). 첫 화면은 수조 안 비율, 상세 화면은 도크 한 줄 */
  const WIDE = { about: [.125, .27], contact: [.875, .25], payments: [.16, .72], otc: [.385, .775], wallet: [.62, .755], infra: [.85, .70] };
  const NARROW = { about: [.25, .15], contact: [.75, .165], payments: [.26, .645], otc: [.74, .62], wallet: [.26, .855], infra: [.74, .845] };
  let W, H, home, dock, narrow, size, dockSize, dpr;

  function layout() {
    W = innerWidth; H = innerHeight;
    if (!W || !H) return;
    narrow = W < 700 || W / H < 0.9;
    dpr = Math.min(devicePixelRatio || 1, 2);
    gl.setPixelRatio(dpr); gl.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    basin.scale.set(TALL * W / H + 1, TALL + 1, 1); shade.scale.copy(basin.scale);
    const m = Math.max(12, Math.min(44, W * 0.03));
    home = [m, 60, W - 2 * m, H - 60 - Math.max(16, m)];
    const small = W <= 860, dw = Math.min(W - 24, small ? 460 : 720), dh = small ? 72 : 96;
    dock = [(W - dw) / 2, H - dh - (small ? 14 : 18), dw, dh];
    dockSize = small ? Math.min(50, dw / 7.2) : 74;
    size = narrow ? Math.min(W * 0.25, H * 0.135) : Math.min(H * 0.205, W * 0.145);
    U.uDpr.value = dpr; U.uSize.value.set(W, H);
    const hw = TALL / 2 * W / H + 2;
    Object.assign(sun.shadow.camera, { left: -hw, right: hw, top: 7.5, bottom: -7.5, near: 1, far: 30 });
    sun.shadow.camera.updateProjectionMatrix();

    pad.width = Math.round(W * dpr); pad.height = Math.round(H * dpr);
    const c = pad.getContext('2d'); c.scale(dpr, dpr); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000';
    const one = $('h1').textContent, two = $('.intro p').textContent;
    const big = narrow ? W * 0.064 : Math.min(W * 0.046, H * 0.082), sub = big * (narrow ? 0.7 : 0.52), cy = home[1] + home[3] * (narrow ? .39 : .445);
    c.letterSpacing = `${-big * 0.022}px`; c.font = `500 ${big}px SUIT`; c.fillText(one, W / 2, cy - big * .1);
    c.letterSpacing = '0px'; c.font = `400 ${sub}px SUIT`; c.fillText(two, W / 2, cy + big * 1.22);
    tex.dispose(); tex.needsUpdate = true;
    for (const t of things) if (!t.s) { [t.x, t.y] = goal(t); t.s = view ? dockSize : size; }
  }
  const goal = (t) => {
    if (view) return [dock[0] + dock[2] * (t.i + .5) / 6, dock[1] + dock[3] / 2 - (t.id === view ? (dock[3] > 80 ? 10 : 6) : 0)];
    const [u, v] = (narrow ? NARROW : WIDE)[t.id];
    return [home[0] + home[2] * u, home[1] + home[3] * v];
  };
  const place = (o, x, y, z) => { const k = TALL / H * (DIST - z) / DIST; o.position.set((x - W / 2) * k, (H / 2 - y) * k, z); return k; };

  /* 포인터: 물결, 기울기, 끌기 */
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, lx: -99, ly: -99 };
  let rip = 0, time = 0;
  const ripple = (x, y, a) => U.uRip.value[rip++ % 8].set(x, y, time, a);
  addEventListener('pointermove', (e) => {
    ptr.tx = e.clientX / (innerWidth || 1) - .5; ptr.ty = e.clientY / (innerHeight || 1) - .5;   // 배치 전에도 불릴 수 있다
    if (Math.hypot(e.clientX - ptr.lx, e.clientY - ptr.ly) > 90) { ripple(e.clientX, e.clientY, .28); ptr.lx = e.clientX; ptr.ly = e.clientY; }
  }, { passive: true });
  $('#scene').addEventListener('pointerdown', (e) => ripple(e.clientX, e.clientY, 1));
  for (const t of things) {
    const { el } = t;
    let moved = false;
    el.addEventListener('pointerenter', () => { t.over = true; });
    el.addEventListener('pointerleave', () => { t.over = false; });
    el.addEventListener('pointerdown', (e) => {
      moved = false;
      if (view || e.button) return;
      t.drag = { px: e.clientX, py: e.clientY, dx: t.x - e.clientX, dy: t.y - e.clientY, x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!t.drag) return;
      t.drag.x = e.clientX; t.drag.y = e.clientY;
      if (Math.hypot(e.clientX - t.drag.px, e.clientY - t.drag.py) > 6) moved = true;
    });
    const drop = () => { if (t.drag) { t.drag = null; if (moved) ripple(t.x, t.y, 1); } };
    el.addEventListener('pointerup', drop); el.addEventListener('pointercancel', drop);
    el.addEventListener('click', (e) => {
      if (moved) { e.preventDefault(); moved = false; return; }
      ripple(t.x, t.y, 1);
      if (el.hash === location.hash) { e.preventDefault(); location.hash = ''; }
    });
  }

  let mix = view ? 1 : 0, last = performance.now(), raf = 0;
  const ease = (x) => x * x * (3 - 2 * x), lerp = (a, b, k) => a + (b - a) * k;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (innerWidth !== W || innerHeight !== H) layout();   // 숨은 탭에서 열리면 resize 없이 크기가 바뀌기도 한다
    const dt = Math.max(0, now - last) / 1000;
    if (W && H) step(Math.min(.05, dt), Math.min(.25, dt)); last = now;
  }
  function step(dt, slide = dt) {   // slide: 느린 기기에서도 전환 시간은 지킨다
    const calm = still.matches; if (!calm) time += dt;
    const near = (r) => (calm ? 1 : 1 - Math.exp(-dt * r));
    mix = calm ? +!!view : Math.max(0, Math.min(1, mix + (view ? slide : -slide) / .75));
    const k = ease(mix);
    ptr.x += (ptr.tx - ptr.x) * near(4); ptr.y += (ptr.ty - ptr.y) * near(4);

    U.uTime.value = time;
    U.uRect.value.set(...home.map((v, n) => lerp(v, dock[n], k)));
    U.uRadius.value = lerp(narrow ? 26 : 34, dock[3] * .36, k);
    const deep = narrow ? W * .04 : Math.min(W * .034, H * .055);
    U.uStep.value = lerp(deep, 7, k);
    U.uTilt.value.set(-ptr.x, -ptr.y).multiplyScalar(calm ? 0 : lerp(16, 0, k));
    shade.material.opacity = lerp(narrow ? .18 : .25, .12, k);
    U.uTextOn.value = 1 - Math.min(1, k * 3.5);

    for (const t of things) {
      let [gx, gy] = goal(t);
      if (!view && !calm) { gx += Math.sin(time * .55 + t.i * 1.9) * size * .025 - ptr.x * 26; gy += Math.cos(time * .7 + t.i * 1.3) * size * .035 - ptr.y * 20; }
      if (t.drag) { gx = t.drag.x + t.drag.dx; gy = t.drag.y + t.drag.dy; }
      if (calm) { t.x = gx; t.y = gy; } else {
        const st = t.drag ? 260 : 62, da = t.drag ? 26 : 11.5;
        t.vx += ((gx - t.x) * st - t.vx * da) * dt; t.vy += ((gy - t.y) * st - t.vy * da) * dt;
        t.x += t.vx * dt; t.y += t.vy * dt;
      }
      const on = t.over || t.el.matches(':focus-visible') || t.id === view;
      t.hover += (on - t.hover) * near(9);
      t.s += ((view ? dockSize : size) - t.s) * near(7);
      const s = t.s * (1 + t.hover * .1), z = lerp(LIFT, .45, k), u = place(t.holder, t.x, t.y, z);
      t.holder.scale.setScalar(s * u / 2.4);
      const wob = calm ? 0 : 1;
      t.model.rotation.set(
        t.rot.x + wob * (Math.sin(time * .6 + t.i) * .06 + ptr.y * .3) - t.vy * .0006,
        t.rot.y * (1 - t.hover * .7) + wob * (Math.sin(time * .5 + t.i * 2) * .1 + ptr.x * .45) + t.vx * .0007,
        t.rot.z + wob * Math.sin(time * .45 + t.i * 1.7) * .04 - t.vx * .0004);
      if (wob) {
        t.parts.float.forEach((o, n) => { o.position.y = t.base[n] + (Math.sin(time * 1.5 + t.i) * .5 + .5) * .13 + t.hover * .1; });
        t.parts.sway.forEach((o) => { o.rotation.z = Math.sin(time * .9) * .05; });
        t.parts.pan.forEach((o) => { o.rotation.z = -Math.sin(time * .9) * .05; });
        t.parts.nod.forEach((o) => { o.rotation.z = Math.sin(time * .8) * .05; });
      }
      const b = t.s * (view ? 1 : 1.08);
      t.el.style.cssText = `width:${b}px;height:${b}px;transform:translate(${t.x - b / 2}px,${t.y - b / 2}px)`;
    }

    /* 동전: 두 번째 단 위를 한 줄로 돈다 */
    const { x: rx, y: ry, z: rw, w: rh } = U.uRect.value, lane = U.uStep.value, inset = lane * 1.5, r = Math.max(U.uRadius.value - lane * .68, 6);
    const w = rw - inset * 2, h = rh - inset * 2, arc = Math.PI * r / 2, a = w - 2 * r, b = h - 2 * r, loop = 2 * (a + b) + 4 * arc;
    coins.forEach((g, n) => {
      let s = ((time * 46 + (n < 5 ? n : n - 5) * lane * 1.25 + (n < 5 ? 0 : loop * .5)) % loop + loop) % loop, x, y;
      const seg = [a, arc, b, arc, a, arc, b, arc]; let q = 0; while (s > seg[q]) s -= seg[q++];
      const f = s / r, S = r * Math.sin(f), C = r * Math.cos(f);
      [x, y] = [[r + s, 0], [r + a + S, r - C], [w, r + s], [w - r + C, h - r + S], [w - r - s, h], [r - S, h - r + C], [0, h - r - s], [r - C, r - S]][q];
      const rad = lane * .36 * Math.max(0, 1 - k * 4);
      const u = place(g, rx + inset + x - ptr.x * 16, ry + inset + y - ptr.y * 16, .1);
      g.visible = rad > .5; g.scale.setScalar(Math.max(rad * u, .0001)); 
    });
    const at = links.findIndex((a) => a.hash === `#${view}`), big = dock[3] > 80;
    if (at >= 0) { const to = dock[0] + dock[2] * (at + .5) / 6; mx = mark < .01 ? to : mx + (to - mx) * near(12); }
    mark += ((view && mix === 1 ? 1 : 0) - mark) * near(12);
    marker.visible = mark > .01;
    if (marker.visible) marker.scale.setScalar((big ? 6 : 5) * mark * place(marker, mx, dock[1] + dock[3] - (big ? 11 : 9), .1));
    gl.render(scene, camera);
  }

  const run = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', run);
  addEventListener('resize', layout);
  Promise.all([document.fonts.load('500 40px SUIT', '신'), document.fonts.load('400 40px SUIT', '돈')]).finally(() => { layout(); run(); root.classList.add('ready'); });
}
