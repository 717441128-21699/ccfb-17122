// 复现主模型的矩阵级联（右乘 + shunt -Y），与状态向量真值逐元素对比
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
const f = 400, k = (2 * Math.PI * f) / c;
const tube = (L: number): M => {
  const p = k * L;
  return [
    { re: Math.cos(p), im: 0 }, { re: 0, im: Z * Math.sin(p) },
    { re: 0, im: Math.sin(p) / Z }, { re: Math.cos(p), im: 0 },
  ];
};
const s = 0.2, L = 0.5;
const Y: C = { re: 0.0002, im: 0.0005 };
const T1 = tube(s), T2 = tube(L - s);
const shunt: M = [
  { re: 1, im: 0 }, { re: 0, im: 0 },
  { re: -Y.re, im: -Y.im }, { re: 1, im: 0 },
];

// 主模型方式：从 T1 开始，右乘 shunt，再右乘 T2
const Tmain = mmul(mmul(T1, shunt), T2);

// 状态向量真值：v_in = T1·shunt·T2·v_out，取 v_out=[0;1]
const apply = (M: M, v: [C, C]): [C, C] => [
  cadd(cmul(M[0], v[0]), cmul(M[1], v[1])),
  cadd(cmul(M[2], v[0]), cmul(M[3], v[1])),
];
let v: [C, C] = [{ re: 0, im: 0 }, { re: 1, im: 0 }];
v = apply(T2, v); v = apply(shunt, v); v = apply(T1, v);
const zTruth = cdiv(v[0], v[1]);
const zMain = cdiv(Tmain[1], Tmain[3]);
console.log('状态真值 Zin:', zTruth.re.toFixed(4), zTruth.im.toFixed(4));
console.log('主模型   Zin:', zMain.re.toFixed(4), zMain.im.toFixed(4));
console.log('一致?', Math.abs(zTruth.re - zMain.re) < 1e-9 && Math.abs(zTruth.im - zMain.im) < 1e-9);
