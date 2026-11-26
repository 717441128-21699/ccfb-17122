// 验证主模型装配：T = T(e0) 起，右乘各段 → T = T(e0)·T(s1)·...·T(tail)
// 状态真值 v_in = T(e0)·T(s1)·...·T(tail)·v_out，末端短路 Zin = B/D
// 用 3 段 + 1 分流的完整例子，直接对照主模型 totalMatrix 的拼装顺序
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

// 几何：e0=0.01, 管段到 0.214 处分流，再到 0.42，尾修正 0.006
const Te0 = tube(0.01), Ta = tube(0.214), Tb = tube(0.42 - 0.214), Ttail = tube(0.006);

// 主模型右乘装配
let T = Te0;
T = mmul(T, Ta);
T = mmul(T, shunt);
T = mmul(T, Tb);
T = mmul(T, Ttail);
const zMain = cdiv(T[1], T[3]);

// 状态真值（反向应用，末端 v=[0;1]）
const apply = (M: M, v: [C, C]): [C, C] => [
  cadd(cmul(M[0], v[0]), cmul(M[1], v[1])),
  cadd(cmul(M[2], v[0]), cmul(M[3], v[1])),
];
let v: [C, C] = [{ re: 0, im: 0 }, { re: 1, im: 0 }];
for (const M of [Ttail, Tb, shunt, Ta, Te0]) v = apply(M, v);
const zTruth = cdiv(v[0], v[1]);
console.log('主模型右乘:', zMain.re.toFixed(4), zMain.im.toFixed(4));
console.log('状态真值  :', zTruth.re.toFixed(4), zTruth.im.toFixed(4));
