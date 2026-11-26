// 直接用教科书链矩阵算整管 Zin，不经过 totalMatrix，验证 401Hz 是否为峰
const c = 345, rho = 1.2;
type C = { re: number; im: number };
const cmul = (a: C, b: C): C => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cdiv = (a: C, b: C): C => {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};
const r = 0.0092, Z = (rho * c) / (Math.PI * r * r);
const L = 0.42 + 0.82 * 0.005 + 0.61 * 0.0092; // 含两端修正
for (const f of [150, 200, 300, 380, 401, 420, 500, 600]) {
  const w = 2 * Math.PI * f;
  const vb = Math.sqrt((2 * 1.84e-5) / (rho * w));
  const alpha = (0.62 * vb) / (r * r);
  const a = alpha * L, b = (w / c) * L;
  const cosh: C = { re: Math.cosh(a) * Math.cos(b), im: Math.sinh(a) * Math.sin(b) };
  const sinh: C = { re: Math.sinh(a) * Math.cos(b), im: Math.cosh(a) * Math.sin(b) };
  const zin = cdiv(cmul({ re: Z, im: 0 }, sinh), cosh); // Zc tanh
  console.log(f, 'Re', zin.re.toExponential(2), 'Im', zin.im.toExponential(2));
}
