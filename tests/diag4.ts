import { inputImpedance, FluteGeometry, Hole, BoreSample } from '../src/acoustics.ts';

const r0 = 0.0092;
const bore: BoreSample[] = [{ x: 0, r: r0 }, { x: 0.5, r: r0 }];
const holes: Hole[] = [
  { id: 'blow', kind: 'embouchure', x: 0, radius: 0.005, wall: 0.003, state: 'open', patches: 0, index: 0 },
];
const g: FluteGeometry = { tubeLength: 0.5, bore, holes };
// 等效总长 = 0.82*5mm + 0.5 + 0.61*9.2mm
const Leff = 0.82 * 0.005 + 0.5 + 0.61 * 0.0092;
const fRes = 345 / (2 * Leff);
console.log('Leff =', Leff.toFixed(4), '理论共振', fRes.toFixed(2), 'Hz');
for (const f of [100, 200, 250, 280, 300, 320, 330, 340, 350, 400, 500, 600, 660]) {
  const z = inputImpedance(g, f);
  console.log(String(f).padStart(4), 'Re', z.re.toExponential(2), 'Im', z.im.toExponential(2));
}
