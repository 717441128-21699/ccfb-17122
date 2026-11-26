import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: L, r: r0 }];

const build = (withMembrane: boolean): FluteGeometry => ({
  tubeLength: L,
  bore,
  holes: [
    { id: 'blow', kind: 'embouchure', x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    ...(withMembrane ? [{
      id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0,
    }] : []),
  ],
});

for (const withMem of [false, true]) {
  console.log(`\n=== 膜孔: ${withMem ? '有' : '无'} ===`);
  const g = build(withMem);
  for (let f = 100; f <= 1600; f += 50) {
    const z = inputImpedance(g, f);
    console.log(String(f).padStart(4), 'Re', z.re.toExponential(2), 'Im', z.im.toExponential(2));
  }
}
