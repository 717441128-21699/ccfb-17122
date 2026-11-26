const c = 345, rho = 1.2;
const rh = 0.0046, boreR = 0.0092, wall = 0.0035, f = 400;
const Zh = (rho * c) / (Math.PI * rh * rh);
const Zbore = (rho * c) / (Math.PI * boreR * boreR);
const endCorr = 1.12 * rh * (1 + 0.18 * (boreR / rh) ** 1.4);
const t = wall + endCorr;
const k = (2 * Math.PI * f) / c;
console.log('Zh =', Zh.toFixed(0), ' Zbore =', Zbore.toFixed(0), ' 比值 Zh/Zbore =', (Zh / Zbore).toFixed(2));
console.log('t_eff =', (t * 1000).toFixed(2), 'mm  k·t =', (k * t).toFixed(4));
console.log('1/(k t) =', (1 / (k * t)).toFixed(2), '→ coth 近似值');
// 开孔理想分流比 Y·Zbore = Zbore / (Zh·coth) ≈ Zbore·(k t)/Zh
const ratio = Zbore * (k * t) / Zh;
console.log('理想 Y·Zbore ≈', ratio.toFixed(3));
// 物理上音孔面积/主管面积
console.log('面积比 Ah/Ab =', ((rh / boreR) ** 2).toFixed(3));
