/** 参考模型独立导出（供 diag19 对比，物理公式与 validate.ts 相同） */
import {
  C_AIR, OPEN_END_CORRECTION, EMBOUCHURE_CORRECTION, TONEHOLE_CORRECTION,
  FluteGeometry, Hole, BoreSample, rAt,
} from '../src/acoustics.ts';

type C = { re: number; im: number };
const cM = (a: C, b: C): C => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cA = (a: C, b: C): C => ({ re: a.re + b.re, im: a.im + b.im });
const cI = (a: C): C => {
  const d = a.re * a.re + a.im * a.im;
  return { re: a.re / d, im: -a.im / d };
};
const cD = (a: C, b: C): C => cM(a, cI(b));
const Zc = (r: number) => (1.2 * C_AIR) / (Math.PI * r * r);

export function referenceZinDump(g: FluteGeometry, f: number): C {
  const w = 2 * Math.PI * f;
  const kOf = (r: number): C => {
    const vb = Math.sqrt((2 * 1.84e-5) / (1.2 * w));
    return { re: (0.62 * vb) / (r * r), im: w / C_AIR };
  };
  let p: C = { re: 1, im: 0 };
  let U: C = { re: 0, im: 0 };
  const applyTube = (len: number, r: number) => {
    const k = kOf(r);
    const Z = Zc(r);
    const a = k.re * len, b = k.im * len;
    const cos: C = { re: Math.cosh(a) * Math.cos(b), im: Math.sinh(a) * Math.sin(b) };
    const sin: C = { re: Math.sinh(a) * Math.cos(b), im: Math.cosh(a) * Math.sin(b) };
    const np = cA(cM(cos, p), cM(cM({ re: Z, im: 0 }, sin), U));
    const nU = cA(cM(cM({ re: 1 / Z, im: 0 }, sin), p), cM(cos, U));
    p = np; U = nU;
  };
  const applyShunt = (Y: C) => { U = cA(U, cM({ re: -Y.re, im: -Y.im }, p)); };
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
      const fMem = 1550, qMem = 8, area = Math.PI * rh * rh;
      const w0 = 2 * Math.PI * fMem;
      const m = 1.2 * 0.15 * area;
      const K = m * w0 * w0, R = (m * w0) / qMem;
      return cD({ re: 0, im: w * area * area }, { re: R * w, im: K - m * w * w });
    }
    const t = h.wall + (h.state === 'patched' ? 0.0009 * h.patches : 0);
    const { sinh, cosh } = hyp(t);
    return cI(cM({ re: Zh, im: 0 }, cD(cosh, sinh)));
  };

  const r0 = g.bore[0].r;
  const e0 = EMBOUCHURE_CORRECTION * (g.holes.find((h) => h.kind === 'embouchure') as Hole).radius;
  applyTube(e0, rAt(g.bore, 0));
  const events = g.holes
    .filter((h) => h.kind !== 'embouchure' && h.state !== 'mark')
    .sort((a, b) => a.x - b.x);
  let cursor = 0;
  for (const h of events) {
    const segLen = h.x - cursor;
    const nStep = Math.max(1, Math.ceil(segLen / 0.006));
    const step = segLen / nStep;
    for (let i = 0; i < nStep; i++) applyTube(step, rAt(g.bore, cursor + step * (i + 0.5)));
    cursor = h.x;
    applyShunt(holeY(h));
  }
  const tailLen = g.tubeLength - cursor;
  const nTail = Math.max(1, Math.ceil(tailLen / 0.006));
  for (let i = 0; i < nTail; i++) {
    const xMid = cursor + (tailLen / nTail) * (i + 0.5);
    applyTube(tailLen / nTail, rAt(g.bore, xMid));
  }
  const rEnd = rAt(g.bore, g.tubeLength);
  applyTube(OPEN_END_CORRECTION * rEnd, rEnd);
  return cD(p, U);
}
