// 独立复算：直接用闭合公式 Zin = Zc (Z_L cosh γL + Zc sinh γL)/(Zc cosh γL + Z_L sinh γL)
// 末端开口 Z_L ≈ 小辐射阻，比较 T 矩阵结果
const c = 345, rho = 1.2, r = 0.0092, L = 0.42 + 0.82 * 0.005 + 0.61 * 0.0092;
const Zc = (rho * c) / (Math.PI * r * r);
const f = 400;
const w = 2 * Math.PI * f;
const vb = Math.sqrt((2 * 1.84e-5) / (rho * w));
const alpha = (1.25 * vb) / (r * r);
console.log('alpha =', alpha.toFixed(3), 'Np/m, alpha*L =', (alpha * L).toFixed(4));

// 约定 e^{jωt}：传播因子 e^{-γx}，γ = α + jω/c
const gamma = { re: alpha, im: w / c };
const gL = { re: gamma.re * L, im: gamma.im * L };
const cosh = { re: Math.cosh(gL.re) * Math.cos(gL.im), im: Math.sinh(gL.re) * Math.sin(gL.im) };
const sinh = { re: Math.sinh(gL.re) * Math.cos(gL.im), im: Math.cosh(gL.re) * Math.sin(gL.im) };
const mul = (a: any, b: any) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const div = (a: any, b: any) => {
  const d = b.re ** 2 + b.im ** 2;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};
const add = (a: any, b: any) => ({ re: a.re + b.re, im: a.im + b.im });
// 末端辐射阻（开口）
const ZL = { re: 0.25 * rho * w * w * (2 * r) ** 2 / c, im: 0 };
const num = add(mul(ZL, cosh), mul({ re: Zc, im: 0 }, sinh));
const den = add(mul({ re: Zc, im: 0 }, cosh), mul(ZL, sinh));
const zin = div(num, den);
console.log('闭合公式 Zin @400Hz:', zin.re.toExponential(2), zin.im.toExponential(2));

// 扫一遍找 Re 峰
for (const ff of [200, 300, 380, 395, 400, 405, 420, 500]) {
  const ww = 2 * Math.PI * ff;
  const vb2 = Math.sqrt((2 * 1.84e-5) / (rho * ww));
  const al = (1.25 * vb2) / (r * r);
  const g = { re: al, im: ww / c };
  const gl = { re: g.re * L, im: g.im * L };
  const ch = { re: Math.cosh(gl.re) * Math.cos(gl.im), im: Math.sinh(gl.re) * Math.sin(gl.im) };
  const sh = { re: Math.sinh(gl.re) * Math.cos(gl.im), im: Math.cosh(gl.re) * Math.sin(gl.im) };
  const zl = { re: 0.25 * rho * ww * ww * (2 * r) ** 2 / c, im: 0 };
  const z = div(add(mul(zl, ch), mul({ re: Zc, im: 0 }, sh)),
                add(mul({ re: Zc, im: 0 }, ch), mul(zl, sh)));
  console.log(ff, 'Hz → Re', z.re.toExponential(2), 'Im', z.im.toExponential(2));
}
