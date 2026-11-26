// 无耗光管，末端 p=0，矩阵给出 Zin = jZc tan(kL)
const c = 345, rho = 1.2, r = 0.0092, L = 0.5;
const Zc = (rho * c) / (Math.PI * r * r);
for (const f of [100, 200, 300, 345, 400]) {
  const k = (2 * Math.PI * f) / c;
  const Zin = { re: 0, im: Zc * Math.tan(k * L) };
  console.log('闭合:', f, Zin);
}
console.log('Zc =', Zc.toFixed(1));
// 期望 345Hz 附近 tan 发散（共振），172.5Hz 是第一个共振
