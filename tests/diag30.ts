import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: L, r: r0 }];
// 无孔管
const g0: FluteGeometry = {
  tubeLength: L, bore,
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
      wall, state: 'mark' as const, patches: 0, index: i,
    })),
  ],
};
const z0 = (f: number) => inputImpedance(g0, f);
for (const fz of [403, 804]) {
  console.log(`无孔 谷@${fz}: Re=${z0(fz).re.toExponential(2)}  bg-30=${z0(fz - 30).re.toExponential(2)} bg+30=${z0(fz + 30).re.toExponential(2)} 比值(对min bg)=`, (z0(fz).re / Math.min(z0(fz - 30).re, z0(fz + 30).re)).toFixed(2));
}
// 开第1孔
const g1: FluteGeometry = {
  ...g0,
  holes: g0.holes.map((h) => (h.id === 'h1' ? { ...h, state: 'open' as const } : h)),
};
const z1 = (f: number) => inputImpedance(g1, f);
for (const fz of [491, 811, 1359]) {
  console.log(`开1孔 过零@${fz}: Re=${z1(fz).re.toExponential(2)} bg-30=${z1(fz - 30).re.toExponential(2)} bg+30=${z1(fz + 30).re.toExponential(2)}`);
}
