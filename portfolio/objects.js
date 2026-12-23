// 공간에 떠 있는 오브젝트 6개. 모두 약 2.4 x 2.4 크기 안에 들어온다.
import {
  Group, Mesh, SphereGeometry, CapsuleGeometry, CylinderGeometry, LatheGeometry,
  TorusGeometry, ExtrudeGeometry, Shape, MeshPhysicalMaterial, Vector2, RoundedBoxGeometry,
} from './vendor/three.js';

const vinyl = (color, o = {}) => new MeshPhysicalMaterial({ color, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.5, ...o });
const M = {
  white: vinyl('#F7F2E8'), cream: vinyl('#F2E6D2'), pearl: vinyl('#E9EEF2'), sky: vinyl('#8FD0FF'), blue: vinyl('#4FAEFF'),
  yellow: vinyl('#FFBC2E'), coral: vinyl('#FF8F80'), mint: vinyl('#8FE3C4'),
  skin: vinyl('#FFD2B4', { clearcoat: 0 }), blush: vinyl('#FFAE9C', { clearcoat: 0 }), hair: vinyl('#5A3B2E'), dot: vinyl('#22303C'),
};

function add(parent, geo, mat, [x = 0, y = 0, z = 0] = [], [rx = 0, ry = 0, rz = 0] = [], [sx = 1, sy = 1, sz = 1] = []) {
  const m = new Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const box = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 5, r);
const ball = new SphereGeometry(1, 40, 28);

const coinGeo = (() => {   // 테두리가 도톰한 동전, 축은 y
  const p = [[0, .1], [.7, .1], [.74, .15], [.94, .15], [1, .09], [1, -.09], [.94, -.15], [.74, -.15], [.7, -.1], [0, -.1]];
  return new LatheGeometry(p.reverse().map(([x, y]) => new Vector2(x, y)), 48);
})();
export const coin = (parent, r, mat = M.yellow, pos, rot = [Math.PI / 2, 0, 0]) => add(parent, coinGeo, mat, pos, rot, [r, r, r]);
export const coinMaterial = M.yellow;

function payments() {
  const g = new Group();
  coin(g, 0.44, M.yellow, [0, 1.08, 0]).name = 'float';
  add(g, box(1.45, 2, 0.56, 0.26), M.white, [0, -0.12, 0]);
  add(g, box(1.08, 0.58, 0.1, 0.05), M.sky, [0, 0.4, 0.27]);
  for (let i = 0; i < 9; i++) add(g, box(0.28, 0.19, 0.14, 0.06), i === 8 ? M.yellow : M.pearl, [(i % 3 - 1) * 0.38, -0.16 - (i / 3 | 0) * 0.29, 0.29]);
  g.rotation.set(-0.12, 0.38, -0.1);
  return g;
}

function wallet() {
  const g = new Group();
  coin(g, 0.42, M.yellow, [-0.3, 0.72, -0.04], [Math.PI / 2, 0, 0.2]).name = 'float';
  coin(g, 0.36, M.yellow, [0.36, 0.64, -0.1], [Math.PI / 2, 0, -0.2]);
  add(g, box(2.05, 1.5, 0.62, 0.26), M.coral, [0, -0.2, 0]);
  const s = new Shape();
  s.moveTo(-0.86, 0.36); s.lineTo(0.86, 0.36); s.quadraticCurveTo(1, 0.36, 1, 0.2); s.lineTo(1, -0.08);
  s.quadraticCurveTo(0.92, -0.42, 0, -0.44); s.quadraticCurveTo(-0.92, -0.42, -1, -0.08); s.lineTo(-1, 0.2); s.quadraticCurveTo(-1, 0.36, -0.86, 0.36);
  add(g, new ExtrudeGeometry(s, { depth: 0.08, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 5, curveSegments: 28 }), M.white, [0, 0.16, 0.28]);
  add(g, ball, M.yellow, [0, -0.08, 0.44], [], [0.15, 0.15, 0.09]);
  g.rotation.set(-0.1, -0.36, 0.08);
  return g;
}

function otc() {
  const g = new Group();
  add(g, box(1.15, 0.26, 0.7, 0.12), M.white, [0, -1.08, 0]);
  add(g, new CapsuleGeometry(0.13, 1.9, 8, 20), M.white, [0, -0.08, 0]);
  const beam = new Group(); beam.name = 'sway'; beam.position.y = 0.72; g.add(beam);
  add(beam, box(2.2, 0.2, 0.2, 0.1), M.white);
  add(beam, ball, M.coral, [0, 0, 0.14], [], [0.11, 0.11, 0.07]);
  for (const x of [-0.92, 0.92]) {
    const pan = new Group(); pan.name = 'pan'; pan.position.x = x; beam.add(pan);
    for (const s of [-1, 1]) add(pan, new CylinderGeometry(0.03, 0.03, 1.02, 10), M.pearl, [s * 0.21, -0.5, 0], [0, 0, s * 0.42]);
    add(pan, new CylinderGeometry(0.5, 0.36, 0.17, 40), M.white, [0, -1, 0], [0.25, 0, 0]);
    for (let i = 0; i < 4; i++) coin(pan, 0.29, x < 0 ? M.yellow : M.sky, [0, -0.86 + i * 0.1, 0.02 + i * 0.02], [0.25, 0, 0]);
  }
  g.rotation.set(0.12, 0.16, 0);
  return g;
}

function infra() {
  const g = new Group();
  [[-0.82, M.white], [-0.24, M.mint], [0.34, M.white], [1.02, M.sky]].forEach(([y, mat], i) => {
    const s = new Group(); s.position.y = y; if (i === 3) s.name = 'float'; g.add(s);
    add(s, box(1.95, 0.52, 1.05, 0.18), mat);
    [M.yellow, M.white, M.white].forEach((c, n) => add(s, ball, i === 1 || n === 0 || i === 3 ? c : M.sky, [-0.66 + n * 0.24, 0, 0.51], [], [0.075, 0.075, 0.05]));
    add(s, box(0.6, 0.1, 0.06, 0.03), M.pearl, [0.5, 0, 0.52]);
  });
  g.rotation.set(0.38, -0.5, 0.02);
  return g;
}

function about() {
  const g = new Group();
  const head = new Group(); head.name = 'nod'; head.position.y = 0.42; g.add(head);
  add(head, ball, M.skin, [0, 0, 0], [], [0.74, 0.68, 0.66]);
  add(head, ball, M.hair, [0, 0.12, -0.16], [], [0.83, 0.77, 0.7]);
  add(head, box(1.6, 1.05, 0.62, 0.3), M.hair, [0, -0.32, -0.26]);
  add(head, ball, M.hair, [-0.32, 0.42, 0.3], [0.35, -0.3, 0.55], [0.5, 0.22, 0.36]);
  add(head, ball, M.hair, [0.34, 0.43, 0.29], [0.35, 0.3, -0.55], [0.48, 0.21, 0.36]);
  for (const s of [-1, 1]) {
    add(head, new CapsuleGeometry(0.15, 0.62, 8, 18), M.hair, [s * 0.68, -0.22, 0.12], [0, 0, s * 0.06]);
    add(head, ball, M.dot, [s * 0.25, -0.03, 0.62], [], [0.055, 0.08, 0.04]);
    add(head, ball, M.blush, [s * 0.42, -0.2, 0.535], [0, s * 0.6, 0], [0.1, 0.06, 0.03]);
  }
  add(head, new TorusGeometry(0.09, 0.018, 8, 20, Math.PI * 0.8), M.dot, [0, -0.17, 0.645], [0, 0, Math.PI * 1.1]);
  add(g, new CapsuleGeometry(0.45, 0.35, 10, 28), M.cream, [0, -0.66, -0.02], [], [1.05, 1, 0.85]);
  for (const s of [-1, 1]) {
    add(g, new CapsuleGeometry(0.21, 0.62, 8, 20), M.blue, [s * 0.42, -1.12, 0.22], [0.2, 0, s * 1.15]);
    add(g, ball, M.yellow, [s * 0.14, -1.17, 0.5], [], [0.25, 0.15, 0.18]);
    add(g, new CapsuleGeometry(0.14, 0.42, 8, 18), M.cream, [s * 0.46, -0.66, 0.26], [-0.7, 0, s * 0.32]);
  }
  add(g, box(0.95, 0.6, 0.07, 0.035), M.pearl, [0, -0.78, 0.62], [-0.22, 0, 0]);
  add(g, ball, M.sky, [0, -0.78, 0.665], [], [0.07, 0.07, 0.02]);
  g.rotation.set(0.05, 0.22, 0);
  return g;
}

function contact() {
  const g = new Group();
  add(g, box(2.15, 1.5, 0.3, 0.13), M.white);
  const s = new Shape();
  s.moveTo(-0.86, 0.6); s.lineTo(0.86, 0.6); s.quadraticCurveTo(1.02, 0.58, 0.9, 0.44);
  s.lineTo(0.14, -0.2); s.quadraticCurveTo(0, -0.3, -0.14, -0.2); s.lineTo(-0.9, 0.44); s.quadraticCurveTo(-1.02, 0.58, -0.86, 0.6);
  add(g, new ExtrudeGeometry(s, { depth: 0.04, bevelSize: 0.035, bevelThickness: 0.04, bevelSegments: 5, curveSegments: 16 }), M.sky, [0, 0.05, 0.14]);
  add(g, ball, M.coral, [0, -0.16, 0.24], [], [0.21, 0.21, 0.09]);
  g.rotation.set(-0.15, -0.3, 0.12);
  return g;
}

export const builders = { about, payments, otc, wallet, infra, contact };
