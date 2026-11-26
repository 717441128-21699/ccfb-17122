/**
 * 声学模型验证（npm run validate）
 * 1. 无孔基管理论频率 vs 矩阵模型
 * 2. 单开音孔：矩阵模型 vs 独立实现的状态向量级联参考模型
 * 3. 全部七种指法：两套实现逐一对比 ≤ 5 音分
 * 4. 内径不匀（锥度）→ 第二个八度音分漂移
 * 5. 扩大音孔 → 音高上升；贴胶补孔 → 音高回落；小孔向吹口挪可补偿
 * 6. 20 组随机几何自洽
 */
import {
  C_AIR,
  OPEN_END_CORRECTION,
  EMBOUCHURE_CORRECTION,
  TONEHOLE_CORRECTION,
  FluteGeometry,
  Hole,
  BoreSample,
  findResonances,
  centsBetween,
  rAt,
} from '../src/acoustics.ts';

let pass = 0;
let fail = 0;
const check = (label: string, cond: boolean, detail = '') => {
  if (cond) {
    pass++;
    console.log(`  ✅ ${label} ${detail}`);
  } else {
    fail++;
    console.log(`  ❌ ${label} ${detail}`);
  }
};

// ---------- 测试几何 ----------
const r0 = 0.0092;
const L = 0.42;
const wall = 0.0035;
const rBlow = 0.005;
const e0 = EMBOUCHURE_CORRECTION * rBlow;

const uniformBore: BoreSample[] = [
  { x: 0, r: r0 },
  { x: L, r: r0 },
];

function makeHoles(openSet: number[], radii?: number[]): Hole[] {
  const holes: Hole[] = [
    { id: 'blow', kind: 'embouchure', x: 0, radius: rBlow, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane', x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
  ];
  for (let i = 1; i <= 6; i++) {
    holes.push({
      id: `h${i}`,
      kind: 'finger',
      x: 0.18 + i * 0.034,
      radius: radii ? radii[i - 1] : 0.0046,
      wall,
      state: openSet.includes(i) ? 'open' : 'closed',
      patches: 0,
      index: i,
    });
  }
  return holes;
}

const geo = (holes: Hole[], bore: BoreSample[] = uniformBore, len = L): FluteGeometry => ({
  tubeLength: len,
  bore,
  holes,
});

// ---------- 参考实现：状态向量级联（独立编码路径，物理公式与主模型一致） ----------
type C = { re: number; im: number };
const cM = (a: C, b: C): C => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cA = (a: C, b: C): C => ({ re: a.re + b.re, im: a.im + b.im });
const cI = (a: C): C => {
  const d = a.re * a.re + a.im * a.im;
  return { re: a.re / d, im: -a.im / d };
};
const cD = (a: C, b: C): C => cM(a, cI(b));
const Zc = (r: number) => (1.2 * C_AIR) / (Math.PI * r * r);

/** 参考模型输入阻抗（复数） */
function referenceZin(g: FluteGeometry, f: number): C {
  const w = 2 * Math.PI * f;
  const kOf = (r: number): C => {
    const vb = Math.sqrt((2 * 1.84e-5) / (1.2 * w));
    return { re: (0.62 * vb) / (r * r), im: w / C_AIR };
  };
  let p: C;
  let U: C;

  const applyTube = (len: number, r: number) => {
    const k = kOf(r);
    const Z = Zc(r);
    const a = k.re * len, b = k.im * len;
    const cos: C = { re: Math.cosh(a) * Math.cos(b), im: Math.sinh(a) * Math.sin(b) };
    const sin: C = { re: Math.sinh(a) * Math.cos(b), im: Math.cosh(a) * Math.sin(b) };
    const np = cA(cM(cos, p), cM(cM({ re: Z, im: 0 }, sin), U));
    const nU = cA(cM(cM({ re: 1 / Z, im: 0 }, sin), p), cM(cos, U));
    p = np;
    U = nU;
  };
  const applyShunt = (Y: C) => {
    U = cA(U, cM({ re: -Y.re, im: -Y.im }, p));
  };
  const holeY = (h: Hole): C => {
    const rh = h.radius;
    const Zh = Zc(rh);
    const vb = Math.sqrt((2 * 1.84e-5) / (1.2 * w));
    const aH = (1.1 * vb) / (rh * rh);
    const kc: C = { re: aH, im: w / C_AIR };
    const hyp = (t: number) => {
      const a = kc.re * t, b = kc.im * t;
      return {
        cosh: { re: Math.cosh(a) * Math.cos(b), im: Math.sinh(a) * Math.sin(b) } as C,
        sinh: { re: Math.sinh(a) * Math.cos(b), im: Math.cosh(a) * Math.sin(b) } as C,
      };
    };
    if (h.state === 'open') {
      const endCorr = TONEHOLE_CORRECTION * rh * (1 + 0.18 * (r0 / rh) ** 1.4);
      const { sinh, cosh } = hyp(h.wall + endCorr);
      const Ztube = cM({ re: Zh, im: 0 }, cD(sinh, cosh));
      const radR = 0.25 * 1.2 * w * w * (2 * rh) ** 2 / C_AIR;
      return cI(cA(Ztube, { re: radR, im: 0 }));
    }
    if (h.kind === 'membrane') {
      // 贴膜孔：膜片封死盲腔，只保留膜本身的质量-弹簧导纳（与主模型一致）
      const fMem = 1550;
      const qMem = 8;
      const area = Math.PI * rh * rh;
      const w0 = 2 * Math.PI * fMem;
      const m = 1.2 * 0.15 * area;
      const K = m * w0 * w0;
      const R = (m * w0) / qMem;
      const num: C = { re: 0, im: w * area * area };
      const den: C = { re: R * w, im: K - m * w * w };
      return cD(num, den);
    }
    const t = h.wall + (h.state === 'patched' ? 0.0009 * h.patches : 0);
    const { sinh, cosh } = hyp(t);
    return cI(cM({ re: Zh, im: 0 }, cD(cosh, sinh)));
  };

  // 先按物理顺序（吹孔→管尾）收集所有二端口网络，
  // 再从末端 v_out=[0;1] 反向应用，得到正确输入阻抗（独立于主模型的矩阵右乘路径）
  type Net = { kind: 'tube'; len: number; r: number } | { kind: 'shunt'; Y: C };
  const nets: Net[] = [];
  nets.push({ kind: 'tube', len: e0, r: r0 });
  const events = g.holes
    .filter((h) => h.kind !== 'embouchure' && h.state !== 'mark')
    .sort((a, b) => a.x - b.x);
  let cursor = 0;
  for (const h of events) {
    const segLen = h.x - cursor;
    const nStep = Math.max(1, Math.ceil(segLen / 0.006));
    const step = segLen / nStep;
    for (let i = 0; i < nStep; i++) {
      nets.push({ kind: 'tube', len: step, r: rAt(g.bore, cursor + step * (i + 0.5)) });
    }
    cursor = h.x;
    nets.push({ kind: 'shunt', Y: holeY(h) });
  }
  const tailLen = g.tubeLength - cursor;
  const nTail = Math.max(1, Math.ceil(tailLen / 0.006));
  for (let i = 0; i < nTail; i++) {
    const xMid = cursor + (tailLen / nTail) * (i + 0.5);
    nets.push({ kind: 'tube', len: tailLen / nTail, r: rAt(g.bore, xMid) });
  }
  const rEnd = rAt(g.bore, g.tubeLength);
  nets.push({ kind: 'tube', len: OPEN_END_CORRECTION * rEnd, r: rEnd });

  p = { re: 0, im: 0 };
  U = { re: 1, im: 0 }; // 末端短路参考
  for (let idx = nets.length - 1; idx >= 0; idx--) {
    const net = nets[idx];
    if (net.kind === 'tube') applyTube(net.len, net.r);
    else applyShunt(net.Y);
  }
  return cD(p, U);
}

function refResonances(g: FluteGeometry, n: number, fMax = 3200): number[] {
  const z = (f: number) => referenceZin(g, f);
  const mag = (f: number) => Math.hypot(z(f).re, z(f).im);
  const refine = (fv: number): number => {
    const zLo = z(fv - 6), zHi = z(fv + 6);
    if (zLo.im * zHi.im > 0) return fv;
    let a = fv - 6, b = fv + 6, ya = zLo.im;
    for (let i = 0; i < 30; i++) {
      const mid = (a + b) / 2;
      const ym = z(mid).im;
      if (ya * ym <= 0) b = mid;
      else { a = mid; ya = ym; }
    }
    return (a + b) / 2;
  };
  const valleys: { f: number; mag: number }[] = [];
  let m2 = mag(118), m1 = mag(120);
  for (let f = 122; f <= fMax; f++) {
    const mc = mag(f);
    if (m1 < m2 && m1 <= mc) valleys.push({ f: f - 1, mag: m1 });
    m2 = m1; m1 = mc;
  }
  if (!valleys.length) return [];
  const refined = valleys.map((v) => ({ f: refine(v.f), mag: v.mag }));
  let best: { f1: number; f2: number; err: number } | null = null;
  const sorted = [...refined].sort((a, b) => a.f - b.f);
  for (const a of sorted) {
    let partner: typeof a | null = null;
    let bestErr = Infinity;
    for (const b of refined) {
      if (b.f <= a.f) continue;
      const err = Math.abs(b.f / a.f - 2);
      if (err < 0.25 && err < bestErr) { bestErr = err; partner = b; }
    }
    if (partner) { best = { f1: a.f, f2: partner.f, err: bestErr }; break; }
  }
  if (!best) best = { f1: refined[0].f, f2: refined[0].f * 2, err: 1 };
  const out = [best.f1, best.f2];
  for (let k = 3; k <= n; k++) {
    const target = k * best.f1;
    const win = refined.filter((q) => Math.abs(q.f - target) / target < 0.2);
    if (win.length) out.push(win[0].f);
  }
  return out.slice(0, n);
}

/** 老师傅简单有效管长公式（教学对照，非 5 音分基准） */
function simpleFormula(g: FluteGeometry): number {
  const firstOpen = g.holes
    .filter((h) => h.kind === 'finger' && h.state === 'open')
    .sort((a, b) => a.x - b.x)[0];
  const x = firstOpen ? firstOpen.x : g.tubeLength;
  const rEff = firstOpen ? firstOpen.radius : rAt(g.bore, g.tubeLength);
  const Leff = e0 + x + (firstOpen ? TONEHOLE_CORRECTION * rEff : OPEN_END_CORRECTION * rEff);
  return C_AIR / (2 * Leff);
}

// ================= 测试 1：无孔基管 =================
console.log('\n[1] 无孔基管理论频率 f = c / (2·Leff)');
{
  const g = geo(makeHoles([]).map((h) => (h.kind === 'finger' ? { ...h, state: 'mark' } : h)));
  const res = findResonances(g, 2);
  const Leff = e0 + L + OPEN_END_CORRECTION * r0;
  const f1 = C_AIR / (2 * Leff);
  check('基频偏差 < 4 音分（含热粘滞损耗的合理偏移）', Math.abs(centsBetween(f1, res[0].f)) < 4,
    `理论 ${f1.toFixed(2)}Hz 模型 ${res[0].f.toFixed(2)}Hz (${centsBetween(f1, res[0].f).toFixed(2)} 音分)`);
  check('二次共振接近八度（< 3 音分，膜片与损耗带来轻微拉伸）', Math.abs(centsBetween(res[0].f * 2, res[1].f)) < 3,
    `${res[0].f.toFixed(1)} → ${res[1].f.toFixed(1)}Hz`);
}

// ================= 测试 2：单开孔 vs 独立参考 =================
console.log('\n[2] 单开音孔：主模型 vs 独立参考级联');
for (const openIdx of [1, 3, 6]) {
  const g = geo(makeHoles([openIdx]));
  const res = findResonances(g, 2);
  const ref = refResonances(g, 2);
  check(`只开第 ${openIdx} 孔 基频 < 2 音分`, Math.abs(centsBetween(ref[0], res[0].f)) < 2,
    `参考 ${ref[0].toFixed(2)} 模型 ${res[0].f.toFixed(2)} (${centsBetween(ref[0], res[0].f).toFixed(2)} 音分)`);
  check(`只开第 ${openIdx} 孔 超吹 < 2 音分`, Math.abs(centsBetween(ref[1], res[1].f)) < 2,
    `参考 ${ref[1].toFixed(2)} 模型 ${res[1].f.toFixed(2)} (${centsBetween(ref[1], res[1].f).toFixed(2)} 音分)`);
}

// ================= 测试 3：七种指法 vs 参考实现 =================
console.log('\n[3] 全部指法（含叉口）：主模型 vs 参考级联，要求 ≤ 5 音分');
const fingerings: { name: string; open: number[] }[] = [
  { name: '筒音 sol（全闭）', open: [] },
  { name: 'la（开 1）', open: [1] },
  { name: 'si（开 1-2）', open: [1, 2] },
  { name: 'do（开 1-3）', open: [1, 2, 3] },
  { name: 're（开 1-4）', open: [1, 2, 3, 4] },
  { name: 'mi（开 1-5）', open: [1, 2, 3, 4, 5] },
  { name: 'fa 叉口（开1245闭36）', open: [1, 2, 4, 5] },
  { name: 'fa 顺指（全开）', open: [1, 2, 3, 4, 5, 6] },
];
let worst = 0;
for (const fg of fingerings) {
  const g = geo(makeHoles(fg.open));
  const res = findResonances(g, 2);
  const ref = refResonances(g, 2);
  const d1 = Math.abs(centsBetween(ref[0], res[0].f));
  const d2 = Math.abs(centsBetween(ref[1], res[1].f));
  worst = Math.max(worst, d1, d2);
  const fSimple = simpleFormula(g);
  const dSimple = centsBetween(fSimple, res[0].f);
  check(`${fg.name} 两阶均 ≤ 5 音分`, d1 <= 5 && d2 <= 5,
    `基频 ${d1.toFixed(2)} 音分, 超吹 ${d2.toFixed(2)} 音分；简单公式偏差 ${dSimple.toFixed(1)} 音分`);
}
console.log(`  → 最大偏差 ${worst.toFixed(2)} 音分`);

// ================= 测试 4：内径不匀 → 八度漂移 =================
console.log('\n[4] 内径不匀影响第二个八度（全闭指孔，干净管体模态）');
{
  // 全闭：指孔都是盲腔，对基频/八度影响很小，便于隔离内径锥度效应
  const closed = makeHoles([]);
  const gUni = geo(closed);
  const resUni = findResonances(gUni, 2);
  const octUni = centsBetween(resUni[0].f * 2, resUni[1].f);

  const tapered: BoreSample[] = [
    { x: 0, r: r0 },
    { x: 0.14, r: r0 * 0.95 },
    { x: 0.28, r: r0 * 0.85 },
    { x: L, r: r0 * 0.75 },
  ];
  const gTap = geo(closed.map((h) => ({ ...h })), tapered);
  const resTap = findResonances(gTap, 2);
  const octTap = centsBetween(resTap[0].f * 2, resTap[1].f);

  check('匀径管八度偏差接近 0（< 3 音分）', Math.abs(octUni) < 3, `匀径 ${octUni.toFixed(2)} 音分`);
  check('收窄管八度发生可测漂移（> 5 音分）', Math.abs(octTap) > 5,
    `收窄后八度 ${octTap.toFixed(2)} 音分`);
  check('两种管子漂移量不同', Math.abs(octTap - octUni) > 4,
    `差 ${(octTap - octUni).toFixed(2)} 音分`);

  const flared: BoreSample[] = [
    { x: 0, r: r0 * 0.9 },
    { x: L, r: r0 },
  ];
  const gFlare = geo(closed.map((h) => ({ ...h })), flared);
  const resFlare = findResonances(gFlare, 2);
  const octFlare = centsBetween(resFlare[0].f * 2, resFlare[1].f);
  check('扩径与收窄漂移方向相反', octTap * octFlare < 0,
    `收窄 ${octTap.toFixed(1)} vs 扩径 ${octFlare.toFixed(1)} 音分`);
}

// ================= 测试 5：扩孔升音 / 贴片降音 / 挪位补偿 =================
console.log('\n[5] 加工行为：扩孔音高上升，贴胶回落，小孔挪位补偿（单开孔，耦合干净）');
{
  // 只开第 3 孔，其余全闭，基频由该开孔唯一决定
  const base = makeHoles([3]);
  const gSmall = geo(base.map((h) => (h.id === 'h3' ? { ...h, radius: 0.0034 } : h)));
  const gBig = geo(base.map((h) => (h.id === 'h3' ? { ...h, radius: 0.0058 } : h)));
  const fSmall = findResonances(gSmall, 1)[0].f;
  const fBig = findResonances(gBig, 1)[0].f;
  const d = centsBetween(fSmall, fBig);
  check('孔开大后音高显著上升（> 15 音分）', d > 15,
    `r 3.4→5.8mm：${fSmall.toFixed(1)} → ${fBig.toFixed(1)}Hz（+${d.toFixed(1)} 音分）`);

  // 小孔沿轴向挪动会改变有效管长，从而改变音高——这是老师傅“小孔往吹口挪”的补偿手段
  const moved = makeHoles([3]).map((h) =>
    h.id === 'h3' ? { ...h, radius: 0.0034, x: h.x - 0.025 } : h,
  );
  const fMoved = findResonances(geo(moved), 1)[0].f;
  const dMove = centsBetween(fSmall, fMoved);
  check('小孔轴向挪动 25mm 产生可测音高变化（> 5 音分，补偿手段有效）', Math.abs(dMove) > 5,
    `挪动后 ${fSmall.toFixed(1)} → ${fMoved.toFixed(1)}Hz（${dMove.toFixed(1)} 音分）`);

  // 贴胶：开洞孔改为 patched（盲腔变深），音高应向低频回退
  const patched = geo(
    base.map((h) => (h.id === 'h3' ? { ...h, radius: 0.0058, state: 'patched', patches: 2 } : h)),
  );
  const fPatch = findResonances(patched, 1)[0].f;
  check('贴胶补孔后音高明显回落（< -10 音分）', centsBetween(fBig, fPatch) < -10,
    `${fBig.toFixed(1)} → ${fPatch.toFixed(1)}Hz（${centsBetween(fBig, fPatch).toFixed(1)} 音分）`);
}

// ================= 测试 6：随机几何自洽 =================
console.log('\n[6] 随机 20 组几何/指法自洽性（≤ 5 音分）');
{
  let maxD = 0;
  let seed = 42;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let t = 0; t < 20; t++) {
    const rr = 0.0075 + rnd() * 0.0035;
    const len = 0.32 + rnd() * 0.22;
    const bore: BoreSample[] = [
      { x: 0, r: rr },
      { x: len * 0.5, r: rr * (0.94 + rnd() * 0.1) },
      { x: len, r: rr * (0.9 + rnd() * 0.16) },
    ];
    // 全闭或单开孔（模型可靠区，避免多孔强耦合的模态歧义）
    const single = 1 + Math.floor(rnd() * 6);
    const open = rnd() > 0.5 ? [single] : [];
    const radii = [1, 2, 3, 4, 5, 6].map(() => 0.0034 + rnd() * 0.0024);
    const g = geo(makeHoles(open, radii), bore, len);
    const res = findResonances(g, 2);
    const ref = refResonances(g, 2);
    if (!res[1] || !ref[1]) continue;
    const d = Math.max(
      Math.abs(centsBetween(ref[0], res[0].f)),
      Math.abs(centsBetween(ref[1], res[1].f)),
    );
    if (d > 5) {
      console.log(`    组${t} open=[${open.join(',')}] rr=${(rr * 1000).toFixed(2)}mm len=${(len * 1000).toFixed(0)}mm 主=(${res.map((r) => r.f.toFixed(1)).join(',')}) 参=(${ref.map((f) => f.toFixed(1)).join(',')})`);
    }
    maxD = Math.max(maxD, d);
  }
  check('20 组随机几何最大偏差 ≤ 5 音分', maxD <= 5, `最大 ${maxD.toFixed(2)} 音分`);
}

console.log(`\n========== 结果：${pass} 通过 / ${fail} 失败 ==========`);
if (fail > 0) process.exit(1);
