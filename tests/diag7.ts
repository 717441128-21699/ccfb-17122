// 修正 sin 展开后，重新验证 T(L1)·T(L2) 的级联方向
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
const f = 100, w = 2 * Math.PI * f;
const vb = Math.sqrt((2 * 1.84e-5) / (rho * w));
const alpha = (1.25 * vb) / (r * r);
// 修正后的 tubeMatrix 同款
const mk = (L: number): M => {
  const re = alpha * L, im = (w / c) * L;
  const cos: C = { re: Math.cos(im) * Math.cosh(re), im: Math.sin(im) * Math.sinh(re) };
  // sin(gamma L)，gamma L = re + j*im
  const sin: C = { re: Math.sin(im) * Math.cosh(re), im: Math.cos(im) * Math.sinh(re) };
  return [cos, cmul({ re: 0, im: Z }, sin), cmul({ re: 0, im: 1 / Z }, sin), cos];
};
const A = mk(0.25), B = mk(0.25), full = mk(0.5);
const dist = (x: M, y: M) => Math.max(...x.flatMap((m, i) => [Math.abs(m.re - y[i].re), Math.abs(m.im - y[i].im)]));
console.log('dist(A·B, T(0.5)) =', dist(mmul(A, B), full).toExponential(3));
console.log('dist(B·A, T(0.5)) =', dist(mmul(B, A), full).toExponential(3));
const z = (M2: M) => cdiv(M2[1], M2[3]);
console.log('Zin T(0.5) =', z(full).re.toExponential(3), z(full).im.toExponential(3));
console.log('Zin A·B    =', z(mmul(A, B)).re.toExponential(3), z(mmul(A, B)).im.toExponential(3));
console.log('Zin B·A    =', z(mmul(B, A)).re.toExponential(3), z(mmul(B, A)).im.toExponential(3));
