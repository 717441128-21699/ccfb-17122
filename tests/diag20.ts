// 两段光管 A、B，验证总矩阵到底是 A·B 还是 B·A 等于 T(总)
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
const r = 0.0092, Z = (rho * c) / (Math.PI * r * r);
const f = 400, w = 2 * Math.PI * f;
const vb = Math.sqrt((2 * 1.84e-5) / (rho * w));
const alpha = (0.62 * vb) / (r * r);
const mk = (L: number): M => {
  const a = alpha * L, b = (w / c) * L;
  const cosh: C = { re: Math.cosh(a) * Math.cos(b), im: Math.sinh(a) * Math.sin(b) };
  const sinh: C = { re: Math.sinh(a) * Math.cos(b), im: Math.cosh(a) * Math.sin(b) };
  return [cosh, cmul({ re: Z, im: 0 }, sinh), cmul({ re: 1 / Z, im: 0 }, sinh), cosh];
};
const A = mk(0.2), B = mk(0.3), full = mk(0.5);
const dist = (x: M, y: M) => Math.max(...x.flatMap((m, i) => [Math.abs(m.re - y[i].re), Math.abs(m.im - y[i].im)]));
console.log('|A·B - T(0.5)| =', dist(mmul(A, B), full).toExponential(3));
console.log('|B·A - T(0.5)| =', dist(mmul(B, A), full).toExponential(3));
const zin = (M2: M) => cdiv(M2[1], M2[3]);
console.log('Zin T(0.5):', zin(full).re.toFixed(1), zin(full).im.toFixed(1));
console.log('Zin A·B   :', zin(mmul(A, B)).re.toFixed(1), zin(mmul(A, B)).im.toFixed(1));
console.log('Zin B·A   :', zin(mmul(B, A)).re.toFixed(1), zin(mmul(B, A)).im.toFixed(1));
