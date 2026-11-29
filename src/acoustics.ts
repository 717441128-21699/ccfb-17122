// ================= 声学模型 =================
// 竹笛按开口管(两端开口)处理:基频 f = c / (2·L有效)
// L有效 = 管长(吹孔到有效末端) + 吹孔修正 + 末端修正
// 音孔修正:孔越小修正越大(Benade 公式),所以小孔要往吹口挪
// 内径不匀:按截面摄动 δf/f = (1/L)∫(ΔS/S)·cos(2πnx/L)dx,
//   高低两个八度的权重函数不同,所以内径起伏对两个八度影响不一样
// 叉口指法:有效孔下方按闭的孔会加长有效管长(把音拉低)

const C_SOUND = 343000; // 声速 mm/s (20°C)

interface BoreBump {
  center: number; // mm,距竹头
  width: number;  // mm,高斯宽度
  amp: number;    // 相对幅度(±)
}

interface BambooDef {
  id: string;
  name: string;
  keyName: string;   // 调门
  solFreq: number;   // 筒音(全按)目标频率 Hz
  length: number;    // mm
  wall: number;      // 壁厚 mm
  r0: number;        // 基准内半径 mm
  bumps: BoreBump[]; // 内径起伏
  desc: string;
}

type HoleKind = 'blow' | 'mem' | 'finger';

interface Hole {
  kind: HoleKind;
  finger: number; // 指孔编号 1..6,1 最靠管尾
  pos: number;    // mm,距竹头(吹口端)
  dia: number;    // mm
  patches: number; // 贴胶次数,每次有效孔径 -0.6mm
}

interface Flute {
  def: BambooDef;
  length: number; // 当前长度(锯过会变短)
  holes: Hole[];
  bumps: BoreBump[]; // 当前内膛起伏(铰膛会改)
}

// 贴胶后的有效孔径
function effDia(h: Hole): number {
  return Math.max(2, h.dia - h.patches * 0.6);
}

// 距竹头 x mm 处的内半径
function boreRadius(fl: Flute, x: number): number {
  let r = fl.def.r0;
  for (const b of fl.bumps) {
    const d = (x - b.center) / b.width;
    r *= 1 + b.amp * Math.exp(-d * d);
  }
  return r;
}

// 音孔末端修正 (Benade): Δ = (壁厚 + 1.6·r孔)·(r管/r孔)²
// 孔越小,修正越大 → 小孔的有效末端更远 → 小孔位置要往吹口方向挪
function holeCorrection(dia: number, boreDia: number, wall: number): number {
  const rh = dia / 2, rb = boreDia / 2;
  return (wall + 1.6 * rh) * (rb / rh) * (rb / rh);
}

// 管口(开放端)修正 ≈ 0.61·r
function openEndCorrection(boreDia: number): number {
  return 0.61 * boreDia / 2;
}

function findHole(fl: Flute, kind: HoleKind, finger: number): Hole | undefined {
  for (const h of fl.holes) {
    if (h.kind === kind && (kind !== 'finger' || h.finger === finger)) return h;
  }
  return undefined;
}

// 某指法下的有效管长(mm)。fingering[i]=true 表示指孔 i+1 开着
function effectiveLength(fl: Flute, fingering: boolean[]): number {
  const blow = findHole(fl, 'blow', 0);
  if (!blow) return 0;
  const wall = fl.def.wall;

  // 有效末端:从吹孔往下数第一个开着的指孔;都没有则到管尾
  let endPos = fl.length;
  let endCorr = openEndCorrection(boreRadius(fl, fl.length) * 2);
  for (let i = 6; i >= 1; i--) {
    const h = findHole(fl, 'finger', i);
    if (h && fingering[i - 1]) {
      endPos = h.pos;
      endCorr = holeCorrection(effDia(h), boreRadius(fl, h.pos) * 2, wall);
      // 叉口:有效孔下方紧接着按闭的孔,每个再拖长一截有效管长
      let factor = 0.45;
      for (let j = i - 1; j >= 1 && j >= i - 2; j--) {
        const hj = findHole(fl, 'finger', j);
        if (hj && !fingering[j - 1]) {
          endCorr += factor * holeCorrection(effDia(hj), boreRadius(fl, hj.pos) * 2, wall);
          factor *= 0.55;
        } else break;
      }
      break;
    }
  }
  const blowCorr = holeCorrection(effDia(blow), boreRadius(fl, blow.pos) * 2, wall);
  return (endPos - blow.pos) + endCorr + blowCorr;
}

// 内径摄动:δf/f = (1/L)∫ σ(x)·cos(2πnx/L)dx, σ = ΔS/S ≈ 2Δr/r
// n=1 基音,n=2 超吹八度 —— 权重不同,所以竹节鼓包对两个八度影响不同
function boreDelta(fl: Flute, blowPos: number, Leff: number, n: number): number {
  const N = 240;
  let r0 = 0;
  for (let k = 0; k < N; k++) {
    const x = (k + 0.5) / N * Leff;
    r0 += boreRadius(fl, Math.min(blowPos + x, fl.length));
  }
  r0 /= N;
  let sum = 0;
  for (let k = 0; k < N; k++) {
    const x = (k + 0.5) / N * Leff;
    const r = boreRadius(fl, Math.min(blowPos + x, fl.length));
    const sigma = 2 * (r - r0) / r0;
    sum += sigma * Math.cos(2 * Math.PI * n * x / Leff);
  }
  return sum / N;
}

interface PitchResult {
  freq: number;     // Hz
  register: number; // 1 平吹 2 超吹
  Leff: number;     // 有效管长 mm
}

// 综合音高:管长 + 修正 + 内径摄动 + 吹气力度(气息越足音越高)
function computeFreq(fl: Flute, fingering: boolean[], breath: number): PitchResult {
  const blow = findHole(fl, 'blow', 0);
  if (!blow) return { freq: 0, register: 1, Leff: 0 };
  const Leff = effectiveLength(fl, fingering);
  const register = breath >= 0.72 ? 2 : 1;
  const delta = boreDelta(fl, blow.pos, Leff, register);
  const neutral = register === 2 ? 0.85 : 0.5;
  const cents = (breath - neutral) * 40; // 气息偏离中性点,最多 ±20 音分左右
  const freq = register * C_SOUND / (2 * Leff) * (1 + delta) * Math.pow(2, cents / 1200);
  return { freq, register, Leff };
}

// 频率 → 十二平均律音名
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function freqToNote(freq: number): { name: string; cents: number } {
  const midi = 69 + 12 * Math.log2(freq / 440);
  const round = Math.round(midi);
  const name = NOTE_NAMES[((round % 12) + 12) % 12] + (Math.floor(round / 12) - 1);
  return { name, cents: Math.round((midi - round) * 100) };
}
