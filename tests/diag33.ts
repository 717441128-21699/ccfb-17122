import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: L, r: r0 }];
const build = (rh: number): FluteGeometry => ({
  tubeLength: L, bore,
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034,
      radius: i === 1 ? rh : 0.0046,
      wall, state: (i === 1 ? 'open' : 'closed') as 'open' | 'closed', patches: 0, index: i,
    })),
  ],
});
// 从小孔到大孔，扫 Im 过零，看工作谷频率怎么走
for (const rh of [0.001, 0.002, 0.003, 0.0046, 0.006]) {
  const g = build(rh);
  const z = (f: number) => inputImpedance(g, f);
  const zeros: string[] = [];
  let prev = z(300).im;
  for (let f = 301; f <= 1000; f++) {
    const cur = z(f).im;
    if (prev * cur < 0) zeros.push(`${f}(Re=${z(f).re.toExponential(1)})`);
    prev = cur;
  }
  console.log(`rh=${(rh * 1000).toFixed(1)}mm Im过零:`, zeros.slice(0, 4).join(' | '));
}
