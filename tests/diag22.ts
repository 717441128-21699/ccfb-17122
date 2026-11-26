// 用状态向量真值 + 真实音孔导纳，扫频找阻抗谷，确定物理上正确的共振频率
const c = 345, rho = 1.2;
type C = { re: number; im: number };
const cmul = (a: C, b: C): C => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cadd = (a: C, b: C): C => ({ re: a.re + b.re, im: a.im + b.im });
const cdiv = (a: C, b: C): C => {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};
const Zc = (r: number) => (rho * c) / (Math.PI * r * r);
const r0 = 0.0092, L = 0.42, wall = 0.0035, rh = 0.0046;
const e0 = 0.82 * 0.005, eTail = 0.61 * r0;
const holeX = 0.214; // 第一孔
const Zh = Zc(rh);

function zin(open: boolean, f: number): C {
  const w = 2 * Math.PI * f, k = w / c;
  const tube = (len: number, r = r0): [C, C, C, C] => {
    const p = k * len, Z = Zc(r);
    return [
      { re: Math.cos(p), im: 0 }, { re: 0, im: Z * Math.sin(p) },
      { re: 0, im: Math.sin(p) / Z }, { re: Math.cos(p), im: 0 },
    ];
  };
  const apply = (M: [C, C, C, C], v: [C, C]): [C, C] => [
    cadd(cmul(M[0], v[0]), cmul(M[1], v[1])),
    cadd(cmul(M[2], v[0]), cmul(M[3], v[1])),
  ];
  // 音孔导纳（无耗近似，低频短管）
  const endCorr = 1.12 * rh * (1 + 0.18 * (r0 / rh) ** 1.4);
  let Y: C;
  if (open) {
    const t = wall + endCorr;
    const kt = k * t;
    // 开口短管（末端 p≈0）：Zin = j Zh tan(k t)
    const Zopen: C = { re: 0, im: Zh * Math.tan(kt) };
    Y = cdiv({ re: 1, im: 0 }, Zopen);
  } else {
    const Zclosed: C = { re: 0, im: -Zh / Math.tan(k * wall) };
    Y = cdiv({ re: 1, im: 0 }, Zclosed);
  }
  const shunt: [C, C, C, C] = [
    { re: 1, im: 0 }, { re: 0, im: 0 },
    { re: -Y.re, im: -Y.im }, { re: 1, im: 0 },
  ];
  // 从末端 v=[0;1] 反向：尾修正 → 尾管 → 分流 → 前管 → 吹孔修正
  let v: [C, C] = [{ re: 0, im: 0 }, { re: 1, im: 0 }];
  v = apply(tube(eTail), v);
  v = apply(tube(L - holeX), v);
  v = apply(shunt, v);
  v = apply(tube(holeX), v);
  v = apply(tube(e0), v);
  return cdiv(v[0], v[1]);
}

// 扫频找 Im 过零（无耗，共振=Im 过零且 Re 小）
for (const open of [false, true]) {
  const zeros: number[] = [];
  let prev = zin(open, 150).im;
  for (let f = 152; f <= 1600; f += 1) {
    const cur = zin(open, f).im;
    if (prev * cur < 0) zeros.push(f);
    prev = cur;
  }
  console.log(`开${open ? '孔' : '孔(闭)'} Im过零(Hz):`, zeros.slice(0, 4).join(', '));
}
