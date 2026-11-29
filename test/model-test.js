// 声学模型验证:加载编译产物,检查模型行为与可解性
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'dist', 'game.js'), 'utf8');
const M = new Function(src + `
  return { BAMBOOS, NOTES, REQUIRED, computeFreq, effectiveLength, targetFreq,
           boreRadius, holeCorrection, effDia, findHole };
`)();

let failures = 0;
function check(name, cond, detail) {
  if (cond) { console.log('  PASS', name, detail || ''); }
  else { failures++; console.log('  FAIL', name, detail || ''); }
}

// 对给定竹子,用二分搜索找吹孔/各孔位置,验证"游戏可通关"
function solveFlute(def) {
  const fl = { def, length: def.length, holes: [], bumps: def.bumps.map(b => ({ ...b })) };
  const breathOf = reg => reg === 2 ? 0.85 : 0.5;
  const centsOf = (note, reg) => {
    const p = M.computeFreq(fl, note.fingering, breathOf(reg));
    return 1200 * Math.log2(p.freq / M.targetFreq(def, note, reg));
  };
  // 1) 先铰膛:把大鼓包铰小(工匠也是先理膛再开孔)
  for (let reams = 0; reams < 10; reams++) {
    let best = null;
    for (const b of fl.bumps) if (!best || Math.abs(b.amp) > Math.abs(best.amp)) best = b;
    if (!best || Math.abs(best.amp) < 0.006) break;
    best.amp *= 0.5;
  }
  // 2) 吹孔定在 100mm,二分管尾长度定筒音(低音5);
  //    若全长仍偏高,吹孔往竹头挪再试
  fl.holes.push({ kind: 'blow', finger: 0, pos: 100, dia: 10, patches: 0 });
  for (let attempt = 0; attempt < 20; attempt++) {
    fl.length = def.length;
    const cFull = centsOf(M.NOTES[0], 1);
    if (cFull > 0.5) { fl.holes[0].pos -= 5; continue; } // 全长还偏高 → 吹孔往头挪
    let lo = fl.holes[0].pos + 200, hi = def.length;
    for (let it = 0; it < 50; it++) {
      const mid = (lo + hi) / 2;
      fl.length = mid;
      const c = centsOf(M.NOTES[0], 1);
      if (Math.abs(c) < 0.3) break;
      if (c < 0) hi = mid; else lo = mid; // 偏低 → 锯短
    }
    break;
  }
  // 3) 从孔一到孔六,逐个二分位置(孔径 7mm)
  for (let k = 1; k <= 6; k++) {
    fl.holes.push({ kind: 'finger', finger: k, pos: 200, dia: 7, patches: 0 });
    const note = M.NOTES[k]; // 孔k开着、以下全开 → 第k个音
    let lo = fl.holes[0].pos + 30, hi = fl.length - 15;
    for (let it = 0; it < 60; it++) {
      const mid = (lo + hi) / 2;
      fl.holes.find(h => h.kind === 'finger' && h.finger === k).pos = mid;
      const c = centsOf(note, 1);
      if (Math.abs(c) < 0.3) break;
      if (c < 0) hi = mid; else lo = mid; // 偏低 → 孔往吹孔挪(缩短有效管长)
    }
  }
  return fl;
}

console.log('== 可解性:五种竹子逐个解出孔位 ==');
for (const def of M.BAMBOOS) {
  const fl = solveFlute(def);
  let worst = 0, worstName = '';
  for (const r of M.REQUIRED) {
    const breath = r.register === 2 ? 0.85 : 0.5;
    const p = M.computeFreq(fl, r.note.fingering, breath);
    const c = Math.abs(1200 * Math.log2(p.freq / M.targetFreq(def, r.note, r.register)));
    if (c > worst) { worst = c; worstName = (r.register === 2 ? '高' : '低') + r.note.name; }
  }
  check(`${def.name}(${def.keyName}) 全部13音最差偏差 < 25音分`, worst < 25,
    `最差 ${worstName} ${worst.toFixed(1)}音分`);
}

console.log('== 单调性 ==');
{
  const def = M.BAMBOOS[0];
  const fl = solveFlute(def);
  const h1 = fl.holes.find(h => h.kind === 'finger' && h.finger === 1);
  const f0 = M.computeFreq(fl, M.NOTES[1].fingering, 0.5).freq;
  h1.dia += 1;
  const f1 = M.computeFreq(fl, M.NOTES[1].fingering, 0.5).freq;
  h1.dia -= 1;
  check('孔扩大 → 音升高', f1 > f0, `${f0.toFixed(2)} → ${f1.toFixed(2)}Hz`);
  const p0 = h1.pos;
  h1.pos += 10;
  const f2 = M.computeFreq(fl, M.NOTES[1].fingering, 0.5).freq;
  h1.pos = p0;
  check('孔往管尾挪 → 音降低', f2 < f0, `${f0.toFixed(2)} → ${f2.toFixed(2)}Hz`);
  h1.patches = 1;
  const f3 = M.computeFreq(fl, M.NOTES[1].fingering, 0.5).freq;
  h1.patches = 0;
  check('贴胶 → 音降低', f3 < f0, `${f0.toFixed(2)} → ${f3.toFixed(2)}Hz`);
}

console.log('== 孔径与修正的关系 ==');
{
  const c1 = M.holeCorrection(5, 16, 5);
  const c2 = M.holeCorrection(8, 16, 5);
  check('孔越小修正越大', c1 > c2, `∅5:${c1.toFixed(1)}mm ∅8:${c2.toFixed(1)}mm`);
}

console.log('== 内径起伏影响八度 ==');
{
  const def = M.BAMBOOS[3]; // 凤眼竹,起伏最大
  const fl = solveFlute(def);
  const p1 = M.computeFreq(fl, M.NOTES[0].fingering, 0.5);
  const p2 = M.computeFreq(fl, M.NOTES[0].fingering, 0.85);
  const octaveCents = 1200 * Math.log2(p2.freq / (2 * p1.freq * Math.pow(2, (0.85 - 0.5) * 40 / 1200)));
  // 去掉气息修正后,八度偏离纯八度的音分数
  const raw = 1200 * Math.log2(p2.freq / p1.freq) - 1200 - 40 * (0.85 - 0.5);
  check('内径起伏使八度不纯(偏离 > 1 音分)', Math.abs(raw) > 1, `八度偏差 ${raw.toFixed(1)} 音分`);
}

console.log('== 叉口指法 ==');
{
  const def = M.BAMBOOS[0];
  const fl = solveFlute(def);
  const fork = M.computeFreq(fl, M.NOTES[6].fingering, 0.5).freq; // 叉口4
  const all = M.computeFreq(fl, M.NOTES[7].fingering, 0.5).freq;  // 全开 #4
  const drop = 1200 * Math.log2(all / fork);
  check('叉口比全开低 60~140 音分(目标100)', drop > 60 && drop < 140, `低 ${drop.toFixed(0)} 音分`);
}

console.log(failures ? `\n${failures} 项失败` : '\n全部通过');
process.exit(failures ? 1 : 0);
