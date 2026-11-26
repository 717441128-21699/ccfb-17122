/**
 * 竹笛管内声学模型
 * ----------------
 * 把整根竹管沿轴线切成若干圆柱小段，每段用 2×2 传递矩阵（声压/体积速度）描述；
 * 每个音孔作为 T 型分流（shunt）阻抗并联在管壁上：
 *
 *   开  孔：带末端修正的短管辐射到大气，孔越小末端修正越长 → 等效音孔位置更靠吹口
 *   闭  孔：一段盲腔，输入阻抗近似纯抗
 *   贴膜孔：盲腔 + 笛膜的质量-弹簧共振导纳
 *
 * 吹孔与管尾都按“带末端修正的开口”处理。整管传输矩阵 T 满足
 * 末端开口 p(L)=0 时，共振条件为 T12(ω)=0，对虚部扫频求根即可得到
 * 基频与超吹（第二个八度）的共振峰。内径不匀通过每段不同的 r 自然进入模型。
 */

// ---------- 物理常数（室温 ~23℃） ----------
export const C_AIR = 345; // 声速 m/s
export const RHO_AIR = 1.2; // 空气密度 kg/m^3

// 末端修正系数
export const OPEN_END_CORRECTION = 0.61; // 无凸缘圆管开口（管尾）
export const EMBOUCHURE_CORRECTION = 0.82; // 吹孔（带唇边，修正更大）
/** 音孔自身短管修正（含孔口辐射 0.61 与入流收缩 0.5 的综合经验值） */
export const TONEHOLE_CORRECTION = 1.12;

export interface Complex {
  re: number;
  im: number;
}

const cadd = (a: Complex, b: Complex): Complex => ({ re: a.re + b.re, im: a.im + b.im });
const csub = (a: Complex, b: Complex): Complex => ({ re: a.re - b.re, im: a.im - b.im });
const cmul = (a: Complex, b: Complex): Complex => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
const cdiv = (a: Complex, b: Complex): Complex => {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};
const cinv = (a: Complex): Complex => {
  const d = a.re * a.re + a.im * a.im;
  return { re: a.re / d, im: -a.im / d };
};
type Mat2 = [Complex, Complex, Complex, Complex]; // 行优先

function matMul(a: Mat2, b: Mat2): Mat2 {
  return [
    cadd(cmul(a[0], b[0]), cmul(a[1], b[2])),
    cadd(cmul(a[0], b[1]), cmul(a[1], b[3])),
    cadd(cmul(a[2], b[0]), cmul(a[3], b[2])),
    cadd(cmul(a[2], b[1]), cmul(a[3], b[3])),
  ];
}

// ---------- 几何数据结构 ----------

/** 内径采样点（米）。x 从吹孔端 0 到管尾 L，rAt 做分段线性插值 */
export interface BoreSample {
  x: number;
  r: number;
}

export type HoleKind = 'embouchure' | 'membrane' | 'finger';
export type HoleState = 'mark' | 'open' | 'closed' | 'patched';

export interface Hole {
  id: string;
  kind: HoleKind;
  /** 距吹孔中心的轴向位置（米） */
  x: number;
  /** 当前实际孔半径（米）；未钻为 0 */
  radius: number;
  /** 该处竹壁厚度（米） */
  wall: number;
  state: HoleState;
  /** 贴胶补孔次数 */
  patches: number;
  /** 指孔序号 1..6（吹孔/膜孔为 0） */
  index: number;
}

export interface FluteGeometry {
  /** 管尾相对吹孔的长度（米），玩家可修短 */
  tubeLength: number;
  bore: BoreSample[];
  holes: Hole[];
}

export const rAt = (bore: BoreSample[], x: number): number => {
  if (x <= bore[0].x) return bore[0].r;
  for (let i = 0; i < bore.length - 1; i++) {
    const a = bore[i];
    const b = bore[i + 1];
    if (x <= b.x) {
      const t = (x - a.x) / (b.x - a.x);
      return a.r + (b.r - a.r) * t;
    }
  }
  return bore[bore.length - 1].r;
};

/** 特征阻抗 Zc = ρc / (πr²) */
const zc = (r: number): number => (RHO_AIR * C_AIR) / (Math.PI * r * r);

/**
 * 复波数（含热粘滞损耗）。无耗模型在分流导纳的极点处会产生反共振假根，
 * 加入真实管壁损耗后输入阻抗变为连续复函数，可用实部峰值稳健定位共振。
 * 损耗取经验增强值（竹纤维壁面比光滑管耗散更大），对共振频率影响 <1 音分。
 * 链参数（ABCD 矩阵）约定 e^{jωt}：γ = α + jω/c。
 */
function complexK(f: number, r: number): { k: Complex; gamma: number } {
  const w = 2 * Math.PI * f;
  const viscBound = Math.sqrt((2 * 1.84e-5) / (1.2 * w)); // 粘滞边界层厚度
  // 圆管热粘滞衰减理论 α ≈ (粘滞+热传导)·δv / r²；竹壁略增，取 0.62 系数
  const alpha = (0.62 * viscBound) / (r * r); // Np/m
  return { k: { re: alpha, im: w / C_AIR }, gamma: alpha };
}

/** 圆柱段链参数矩阵（含热粘滞损耗）：cosh/sinh 形式，长度 L，半径 r */
function tubeMatrix(f: number, L: number, r: number): Mat2 {
  const { k } = complexK(f, r);
  const Z = zc(r);
  const gL: Complex = { re: k.re * L, im: k.im * L };
  // cosh(γL) = cosh a cos b + j sinh a sin b
  const cosh: Complex = {
    re: Math.cosh(gL.re) * Math.cos(gL.im),
    im: Math.sinh(gL.re) * Math.sin(gL.im),
  };
  // sinh(γL) = sinh a cos b + j cosh a sin b
  const sinh: Complex = {
    re: Math.sinh(gL.re) * Math.cos(gL.im),
    im: Math.cosh(gL.re) * Math.sin(gL.im),
  };
  return [
    cosh,
    cmul({ re: Z, im: 0 }, sinh),
    cmul({ re: 1 / Z, im: 0 }, sinh),
    cosh,
  ];
}

/** 分流（并联）导纳 Y 的二端口矩阵：p 连续，U_out = U_in − Y·p（KCL），C 元素为 −Y */
function shuntMatrix(Y: Complex): Mat2 {
  return [
    { re: 1, im: 0 },
    { re: 0, im: 0 },
    { re: -Y.re, im: -Y.im },
    { re: 1, im: 0 },
  ];
}

/**
 * 音孔分流导纳（短管链参数，双曲形式）。
 * 开孔：末端辐射，Y = 1/(Zh·coth(γt) + R_rad) ≈ tanh(γt)/Zh
 * 闭孔：末端封闭，输入阻抗 Z = Zh·coth(γt)，Y = tanh(γt)/Zh
 * 膜孔：在闭孔导纳上并联笛膜的质量-弹簧导纳
 */
export function holeAdmittance(f: number, hole: Hole, boreR: number): Complex {
  const k0 = (2 * Math.PI * f) / C_AIR;
  const rh = hole.radius;
  const Zh = zc(rh);
  const w = 2 * Math.PI * f;
  const vb = Math.sqrt((2 * 1.84e-5) / (1.2 * w));
  const aH = (1.1 * vb) / (rh * rh);
  const gamma: Complex = { re: aH, im: k0 };

  // sinh/cosh(γt)
  const hyp = (t: number) => {
    const a = gamma.re * t;
    const b = gamma.im * t;
    return {
      cosh: { re: Math.cosh(a) * Math.cos(b), im: Math.sinh(a) * Math.sin(b) } as Complex,
      sinh: { re: Math.sinh(a) * Math.cos(b), im: Math.cosh(a) * Math.sin(b) } as Complex,
    };
  };

  let Y: Complex;
  if (hole.state === 'open') {
    // 开孔 = 末端通向大气的短管（开口端 p≈0），输入阻抗 Zh·tanh(γt_eff)。
    // 低频 tanh(γt)≈γt 很小 → 导纳大，产生强分流，这才是开孔决定音高的原因。
    // 末端修正：自由场辐射 0.61·rh 再乘入流/壁厚经验项；孔越小 rh/boreR 越小，
    // 修正相对越长，这就是“小孔要往吹口挪”的来源。
    const endCorr = TONEHOLE_CORRECTION * rh * (1 + 0.18 * (boreR / rh) ** 1.4);
    const { sinh, cosh } = hyp(hole.wall + endCorr);
    const tanh = cdiv(sinh, cosh);
    const Ztube = cmul({ re: Zh, im: 0 }, tanh);
    // 小口辐射阻（实部），让导纳极点不发散
    const radR = 0.25 * RHO_AIR * w * w * (2 * rh) ** 2 / C_AIR;
    Y = cinv(cadd(Ztube, { re: radR, im: 0 }));
  } else if (hole.kind === 'membrane') {
    // 贴膜孔：膜片几乎封死盲腔，低频顺应性可忽略；只保留膜本身的质量-弹簧导纳
    Y = membraneAdmittance(f, rh);
  } else {
    // 闭孔 / 贴片孔：盲腔，封闭端 Zin = Zh·coth(γt)
    const cavDepth = hole.wall + (hole.state === 'patched' ? 0.0009 * hole.patches : 0);
    const { sinh, cosh } = hyp(cavDepth);
    const coth = cdiv(cosh, sinh);
    const Z = cmul({ re: Zh, im: 0 }, coth);
    Y = cinv(Z);
  }
  return Y;
}

/**
 * 笛膜：绷紧的芦苇膜，等效质量-弹簧系统。
 * 共振频率放在 1.4~1.8 kHz，主要给中高频加峰（笛膜的“亮/嘶”音色）。
 * 膜绷得很紧，低频近似刚性封闭（导纳极小，不改变基频音高），
 * 只在膜共振附近及第二个八度显著改变阻抗形状。
 */
function membraneAdmittance(f: number, rh: number): Complex {
  const fMem = 1550; // 膜共振 Hz
  const qMem = 8;
  const area = Math.PI * rh * rh;
  const w = 2 * Math.PI * f;
  const w0 = 2 * Math.PI * fMem;
  // 膜面等效质量取大、刚度由 w0 决定，使吹奏音域内顺应性 1/K 极小、近似刚性
  const m = RHO_AIR * 0.15 * area;
  const K = m * w0 * w0;
  const R = (m * w0) / qMem;
  const num: Complex = { re: 0, im: w * area * area };
  const den: Complex = { re: R * w, im: K - m * w * w };
  return cdiv(num, den);
}

// ---------- 整管传输矩阵 ----------

interface Event {
  x: number;
  hole?: Hole;
}

/**
 * 计算某一指法下整管的传输矩阵（吹孔参考面 → 管尾开口参考面）。
 * 吹孔末端修正与管尾修正都折算成等效管长。
 */
function totalMatrix(geo: FluteGeometry, f: number): Mat2 {
  const blow = geo.holes.find((h) => h.kind === 'embouchure')!;
  const membrane = geo.holes.find((h) => h.kind === 'membrane');

  // 吹孔端：开口末端修正（等效延长管）
  const e0 = EMBOUCHURE_CORRECTION * blow.radius;
  let T: Mat2 = tubeMatrix(f, e0, rAt(geo.bore, 0));
  // 标准链矩阵 v_in = M·v_out；波先过 A 后过 B → v_in = A·B·v_out，右乘级联
  const append = (M: Mat2) => {
    T = matMul(T, M);
  };

  const events: Event[] = geo.holes
    .filter((h) => h.kind !== 'embouchure' && h.state !== 'mark')
    .map((h) => ({ x: h.x, hole: h }))
    .sort((a, b) => a.x - b.x);

  let cursor = 0;
  const pushTube = (to: number) => {
    const segLen = to - cursor;
    if (segLen > 1e-9) {
      // 分段处理内径变化：每 6mm 一段，取该段中点半径
      const nStep = Math.max(1, Math.ceil(segLen / 0.006));
      const step = segLen / nStep;
      for (let i = 0; i < nStep; i++) {
        const xMid = cursor + step * (i + 0.5);
        append(tubeMatrix(f, step, rAt(geo.bore, xMid)));
      }
      cursor = to;
    }
  };

  for (const ev of events) {
    pushTube(ev.x);
    if (ev.hole) {
      const boreR = rAt(geo.bore, ev.x);
      const Y = holeAdmittance(f, ev.hole, boreR);
      append(shuntMatrix(Y));
    }
  }
  pushTube(geo.tubeLength);

  // 管尾开口末端修正
  const rEnd = rAt(geo.bore, geo.tubeLength);
  append(tubeMatrix(f, OPEN_END_CORRECTION * rEnd, rEnd));

  // 膜孔在未贴膜时（游戏里默认已贴）不做额外处理
  void membrane;
  return T;
}

/** 输入阻抗 Z_in = T12 / T22（末端 p=0 时）；共振峰为其实部最大值 */
export function inputImpedance(geo: FluteGeometry, f: number): Complex {
  const T = totalMatrix(geo, f);
  return cdiv(T[1], T[3]);
}

export interface Resonance {
  f: number;
  /** 第几阶（1=基频，2=超吹八度） */
  order: number;
  /** 阻抗峰高度（相对值，用于判断峰是否有效） */
  magnitude: number;
}

/**
 * 找前 n 个工作共振（基频 + 超吹八度）。
 * 两端开口管的工作模态是输入阻抗【模值 |Z| 的局部最小】且 Im(Z)≈0；
 * 反共振是 |Z| 峰，其 Im 也过零，故必须先用 |Z| 谷排除反共振。
 * 音孔腔体还会引入浅杂谷，靠谐波关系 f2≈2·f1 锁定真正的工作对：
 *  1) 收集所有 |Z| 局部最小点，各自用最近的 Im 过零精修；
 *  2) 在谷点中选具有最接近 2 倍频伙伴、且频率最低的一对作为 f1/f2；
 *  3) 更高阶沿谐波列外推。
 */
export function findResonances(geo: FluteGeometry, n = 2, fMax = 3200): Resonance[] {
  const z = (f: number) => inputImpedance(geo, f);
  const mag = (f: number) => Math.hypot(z(f).re, z(f).im);

  /** 谷点附近用 Im 过零精修；无过零则保留谷点 */
  const refine = (fv: number): number => {
    const zLo = z(fv - 6);
    const zHi = z(fv + 6);
    if (zLo.im * zHi.im > 0) return fv;
    let lo = fv - 6;
    let hi = fv + 6;
    let yLo = zLo.im;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      const yMid = z(mid).im;
      if (yLo * yMid <= 0) hi = mid;
      else { lo = mid; yLo = yMid; }
    }
    return (lo + hi) / 2;
  };

  // 1) |Z| 局部最小
  const valleys: { f: number; mag: number }[] = [];
  let mPrev2 = mag(118);
  let mPrev1 = mag(120);
  for (let f = 122; f <= fMax; f++) {
    const mCur = mag(f);
    if (mPrev1 < mPrev2 && mPrev1 <= mCur) valleys.push({ f: f - 1, mag: mPrev1 });
    mPrev2 = mPrev1;
    mPrev1 = mCur;
  }
  if (valleys.length === 0) return [];
  const refined = valleys.map((v) => ({ f: refine(v.f), mag: v.mag }));

  // 2) 谐波对选择：取【频率最低】且具有合格二倍频伙伴（比值 2±25%）的谷作为基频。
  //    工作基频总是最低频的强共振谷；更高频的谷即使谐波比更准也是高阶/杂模。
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

  const out: Resonance[] = [
    { f: best.f1, order: 1, magnitude: mag(best.f1) },
    { f: best.f2, order: 2, magnitude: mag(best.f2) },
  ];
  for (let k = 3; k <= n; k++) {
    const target = k * best.f1;
    const win = refined.filter((q) => Math.abs(q.f - target) / target < 0.2);
    if (win.length) out.push({ f: win[0].f, order: k, magnitude: win[0].mag });
  }
  return out.slice(0, n);
}

// ---------- 音分工具 ----------

export const centsBetween = (fTarget: number, fActual: number): number =>
  1200 * Math.log2(fActual / fTarget);

export const freqFromCents = (fRef: number, cents: number): number =>
  fRef * Math.pow(2, cents / 1200);

/** 最接近的十二平均律音名（含偏移音分） */
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function nearestNote(f: number): { name: string; midi: number; cents: number } {
  const midi = 69 + 12 * Math.log2(f / 440);
  const rounded = Math.round(midi);
  return {
    name: NAMES[((rounded % 12) + 12) % 12] + (Math.floor(rounded / 12) - 1),
    midi: rounded,
    cents: 100 * (midi - rounded),
  };
}
