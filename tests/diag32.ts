import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';
const r0 = 0.0092, L = 0.42, wall = 0.0035;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: L, r: r0 }];
// 只有吹孔，无膜无指孔，最干净
const g: FluteGeometry = {
  tubeLength: L, bore,
  holes: [
    { id: 'blow', kind: 'embouchure' as const, x: 0, radius: 0.005, wall, state: 'open', patches: 0, index: 0 },
  ],
};
const z = (f: number) => inputImpedance(g, f);
console.log('干净光管（理论基频≈401, 八度≈803）:');
for (let f = 380; f <= 425; f += 5) {
  console.log(`  ${f}: Re=${z(f).re.toExponential(2)} Im=${z(f).im.toExponential(2)}`);
}
console.log('  --- 八度 ---');
for (let f = 785; f <= 825; f += 5) {
  console.log(`  ${f}: Re=${z(f).re.toExponential(2)} Im=${z(f).im.toExponential(2)}`);
}
