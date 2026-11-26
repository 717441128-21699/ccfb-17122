import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const g: FluteGeometry = {
  tubeLength: L,
  bore: [{ x: 0, r: r0 }, { x: L, r: r0 }],
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
    { id: 'mem', kind: 'membrane' as const, x: 0.095, radius: 0.0048, wall, state: 'closed', patches: 0, index: 0 },
    ...[1, 2, 3, 4, 5, 6].map((i) => ({
      id: 'h' + i, kind: 'finger' as const, x: 0.18 + i * 0.034, radius: 0.0046,
      wall, state: (i <= 3 ? 'open' : 'closed') as 'open' | 'closed', patches: 0, index: i,
    })),
  ],
};
const z = (f: number) => inputImpedance(g, f);
// Im 过零（含符号变化方向）
let prev = z(150).im;
const zeros: number[] = [];
for (let f = 151; f <= 2000; f++) {
  const cur = z(f).im;
  if (prev * cur < 0) zeros.push(f);
  prev = cur;
}
console.log('Im 过零:', zeros.join(', '));
// 对每个过零，看 2 倍频处是否也有过零
for (const fz of zeros) {
  const near = zeros.filter((q) => Math.abs(q - 2 * fz) / (2 * fz) < 0.1);
  console.log(`  ${fz}Hz 二倍频伙伴:`, near.join(',') || '无');
}
