import { inputImpedance, FluteGeometry, Hole, BoreSample, findResonances, holeAdmittance } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: L, r: r0 }];
const mk = (firstOpen: boolean): FluteGeometry => ({
  tubeLength: L,
  bore,
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
      wall, state: (firstOpen && i === 1 ? 'open' : 'closed') as 'open' | 'closed', patches: 0, index: i,
    })),
  ],
});
const gClosed = mk(false);
const gOpen = mk(true);
console.log('全闭共振:', findResonances(gClosed, 1).map((r) => r.f.toFixed(1)));
console.log('开1孔共振:', findResonances(gOpen, 1).map((r) => r.f.toFixed(1)));

// 直接看第一孔在 400Hz 的分流导纳量级
const h1 = gOpen.holes.find((h) => h.id === 'h1')!;
const Y = holeAdmittance(400, h1, r0);
const ZcMain = (1.2 * 345) / (Math.PI * r0 * r0);
console.log('开孔 Y@400 =', Y, ' 主管 Zc =', ZcMain.toFixed(1), ' Y·Zc =', (Y.re * ZcMain).toExponential(2), (Y.im * ZcMain).toExponential(2));
const h1c = gClosed.holes.find((h) => h.id === 'h1')!;
const Yc = holeAdmittance(400, h1c, r0);
console.log('闭孔 Y@400 =', Yc, ' Yc·Zc =', (Yc.re * ZcMain).toExponential(2), (Yc.im * ZcMain).toExponential(2));
