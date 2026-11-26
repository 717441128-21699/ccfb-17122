import { inputImpedance, FluteGeometry, Hole, BoreSample, findResonances } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: L, r: r0 }];
const g = (openIdx: number): FluteGeometry => ({
  tubeLength: L, bore,
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
      wall, state: (i === openIdx ? 'open' : 'closed') as 'open' | 'closed', patches: 0, index: i,
    })),
  ],
});
for (const idx of [1, 3, 6]) {
  const fl = g(idx);
  const z = (f: number) => inputImpedance(fl, f);
  const zeros: number[] = [];
  let prev = z(120).im;
  for (let f = 121; f <= 2400; f++) {
    const cur = z(f).im;
    if (prev * cur < 0) zeros.push(f);
    prev = cur;
  }
  console.log(`开第${idx}孔 Im过零:`, zeros.slice(0, 8).join(','));
  console.log('  findResonances(2):', JSON.stringify(findResonances(fl, 2)));
}
