// 参考的前向状态传播：从输入 v_in=[1;0] 开始，依次 apply T1, shunt, T2（物理顺序）
// 看它算出的 Zin（末端 p/U）对应 A·B 还是 B·A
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
const Y: C = { re: 0.0002, im: 0.0005 };
const shunt: M = [{ re: 1, im: 0 }, { re: 0, im: 0 }, { re: -Y.re, im: -Y.im }, { re: 1, im: 0 }];
const T1 = tube(0.2), T2 = tube(0.3);
const apply = (M: M, v: [C, C]): [C, C] => [
  cadd(cmul(M[0], v[0]), cmul(M[1], v[1])),
  cadd(cmul(M[2], v[0]), cmul(M[3], v[1])),
];
// 参考前向：v 从 [1;0] 起，apply T1 → shunt → T2，最后 Zin = p_end/U_end
let vf: [C, C] = [{ re: 1, im: 0 }, { re: 0, im: 0 }];
for (const M of [T1, shunt, T2]) vf = apply(M, vf);
const zFwd = cdiv(vf[0], vf[1]);

// 两种矩阵乘积，末端短路 Zin = B/D
const zAB = cdiv(mmul(mmul(T1, shunt), T2)[1], mmul(mmul(T1, shunt), T2)[3]);
const zBA = cdiv(mmul(mmul(T2, shunt), T1)[1], mmul(mmul(T2, shunt), T1)[3]);
console.log('参考前向 Zin =', zFwd.re.toFixed(3), zFwd.im.toFixed(3));
console.log('T1·S·T2 B/D =', zAB.re.toFixed(3), zAB.im.toFixed(3));
console.log('T2·S·T1 B/D =', zBA.re.toFixed(3), zBA.im.toFixed(3));
