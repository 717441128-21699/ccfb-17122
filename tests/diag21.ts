// 单管长 L，中间 x=s 处有分流导纳 Y，末端短路(p=0)。
// 闭合结果：从输入看，Zin = (A·Zs + B)/(C·Zs + D) 形式不好直接用，
// 改用状态向量真值：给定 U_out=1（短路时 p_out=0），正向传播算 p_in, U_in，Zin=p_in/U_in
// 再分别用两种 shunt 符号的矩阵级联，看哪个与状态向量一致。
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
const f = 400, w = 2 * Math.PI * f, k = w / c;
const tube = (L: number): M => {
  const p = k * L;
  return [
    { re: Math.cos(p), im: 0 },
    { re: 0, im: Z * Math.sin(p) },
    { re: 0, im: Math.sin(p) / Z },
    { re: Math.cos(p), im: 0 },
  ];
};
const s = 0.2, L = 0.5;
const Y: C = { re: 0.0002, im: 0.0005 }; // 任意分流导纳

// 真值：状态向量，末端 v_out=[0;1]，从右向左应用矩阵 v_in = M v_out
// 顺序：先 T2（s→L），再 shunt，再 T1（0→s）
const T1 = tube(s), T2 = tube(L - s);
const shunt = (sign: number): M => [
  { re: 1, im: 0 }, { re: 0, im: 0 },
  { re: sign * Y.re, im: sign * Y.im }, { re: 1, im: 0 },
];
const vOut: [C, C] = [{ re: 0, im: 0 }, { re: 1, im: 0 }];
const apply = (M: M, v: [C, C]): [C, C] => [
  cadd(cmul(M[0], v[0]), cmul(M[1], v[1])),
  cadd(cmul(M[2], v[0]), cmul(M[3], v[1])),
];
// 物理顺序：v_in = T1 · shunt · T2 · v_out
let v = apply(T2, vOut);
v = apply(shunt(-1), v); // KCL: U 减少 → 矩阵 C 元素为 -Y
v = apply(T1, v);
const zTruth = cdiv(v[0], v[1]);

// 矩阵级联（右乘，与主模型一致）
for (const sign of [1, -1]) {
  const Tot = mmul(mmul(T1, shunt(sign)), T2);
  const z = cdiv(Tot[1], Tot[3]); // 短路 Zin = B/D
  console.log(`shunt C=${sign === 1 ? '+Y' : '-Y'}: Zin=`, z.re.toFixed(3), z.im.toFixed(3),
    sign === -1 && Math.abs(z.re - zTruth.re) < 1e-9 ? '← 与状态向量真值一致' : '');
}
console.log('状态向量真值 Zin =', zTruth.re.toFixed(3), zTruth.im.toFixed(3));
