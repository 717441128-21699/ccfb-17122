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
const k: C = { re: alpha, im: w / c };

// 通用构造：直接对复 kL 用 exp 定义，避免三角/双曲混用的约定问题
const mkGeneric = (kL: C): M => {
  const ex = (z: C): C => ({
    re: Math.exp(z.re) * Math.cos(z.im),
    im: Math.exp(z.re) * Math.sin(z.im),
  });
  const ep = ex(kL), en = ex({ re: -kL.re, im: -kL.im });
  const cosh: C = { re: (ep.re + en.re) / 2, im: (ep.im + en.im) / 2 };
  const sinh: C = { re: (ep.re - en.re) / 2, im: (ep.im - en.im) / 2 };
  return [cosh, cmul({ re: 0, im: Z }, sinh), cmul({ re: 0, im: 1 / Z }, sinh), cosh];
};
const A = mkGeneric(cmul(k, { re: 0.25, im: 0 }));
const B = mkGeneric(cmul(k, { re: 0.25, im: 0 }));
const full = mkGeneric(cmul(k, { re: 0.5, im: 0 }));
const ab = mmul(A, B);
const ba = mmul(B, A);
const dist = (x: M, y: M) => Math.max(...x.flatMap((m, i) => [Math.abs(m.re - y[i].re), Math.abs(m.im - y[i].im)]));
console.log('dist(A·B, T(0.5)) =', dist(ab, full).toExponential(3));
console.log('dist(B·A, T(0.5)) =', dist(ba, full).toExponential(3));

// 再看 Zin 符号
const zAB = cdiv(ab[1], ab[3]);
const zFull = cdiv(full[1], full[3]);
console.log('Zin A·B =', zAB.re.toExponential(3), zAB.im.toExponential(3));
console.log('Zin full=', zFull.re.toExponential(3), zFull.im.toExponential(3));
