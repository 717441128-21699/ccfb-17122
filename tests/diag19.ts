import { inputImpedance as mainZ, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
// 复制参考实现核心
import { referenceZinDump } from './refdump.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: L, r: r0 }];
const g: FluteGeometry = {
  tubeLength: L,
  bore,
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
      wall, state: (i <= 3 ? 'open' : 'closed') as 'open' | 'closed', patches: 0, index: i,
    })),
  ],
};
for (const f of [200, 300, 400, 500, 600, 800]) {
  const a = mainZ(g, f);
  const b = referenceZinDump(g, f);
  console.log(f, 'main', a.re.toExponential(2), a.im.toExponential(2),
    ' ref', b.re.toExponential(2), b.im.toExponential(2));
}
