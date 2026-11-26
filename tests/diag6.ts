// 逐步复现 tubeMatrix + 串联，对照 jZc tan(kL)
const c = 345, rho = 1.2;
type C = { re: number; im: number };
const cmul = (a: C, b: C): C => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cadd = (a: C, b: C): C => ({ re: a.re + b.re, im: a.im + b.im });
const cdiv = (a: C, b: C): C => {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};
type M = [C, C, C, C];
const mmul = (a: M, b: M): M => [
  cadd(cmul(a[0], b[0]), cmul(a[1], b[2])),
  cadd(cmul(a[0], b[1]), cmul(a[1], b[3])),
  cadd(cmul(a[2], b[0]), cmul(a[3], b[2])),
  cadd(cmul(a[2], b[1]), cmul(a[3], b[3])),
];

const r = 0.0092, L = 0.5, f = 100;
const Z = (rho * c) / (Math.PI * r * r);
const w = 2 * Math.PI * f;
const vb = Math.sqrt((2 * 1.84e-5) / (rho * w));
const alpha = (1.25 * vb) / (r * r);
console.log('alpha', alpha);

// 主模型同款
const k: C = { re: alpha, im: w / c };
const kL = cmul(k, { re: L, im: 0 });
const cos: C = { re: Math.cos(kL.im) * Math.cosh(kL.re), im: Math.sin(kL.im) * Math.sinh(kL.re) };
const sin: C = { re: Math.sin(kL.im) * Math.cosh(kL.re), im: Math.cos(kL.im) * Math.sinh(kL.re) };
const T: M = [cos, cmul({ re: 0, im: Z }, sin), cmul({ re: 0, im: 1 / Z }, sin), cos];

// 末端 p=0：Zin = T12/T22
const zin = cdiv(T[1], T[3]);
console.log('矩阵 Zin @100Hz:', zin.re.toExponential(3), zin.im.toExponential(3));

// 闭合有耗公式：jZc tan(γL)（短路末端）
const tan = cdiv(sin, cos);
const zClosed = cmul({ re: 0, im: Z }, tan);
console.log('jZc tan γL  :', zClosed.re.toExponential(3), zClosed.im.toExponential(3));

// 无耗基准
console.log('无耗 jZc tan(kL):', (Z * Math.tan((w / c) * L)).toExponential(3));
