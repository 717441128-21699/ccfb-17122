// 目标：单段管链矩阵应给出 Zin = Zc tanh(γL)（正实部）
// 逐步检查我的 tubeMatrix 四元素
const c = 345, rho = 1.2;
type C = { re: number; im: number };
const cmul = (a: C, b: C): C => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cdiv = (a: C, b: C): C => {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};
const r = 0.0092, L = 0.5097, Z = (rho * c) / (Math.PI * r * r);
const f = 100, w = 2 * Math.PI * f;
const vb = Math.sqrt((2 * 1.84e-5) / (rho * w));
const alpha = (1.25 * vb) / (r * r);
const x = alpha * L, y = (w / c) * L;

// 我当前的实现：cos/sin 用 cos(jγL) 的三角形式
const cosMine = { re: Math.cos(y) * Math.cosh(x), im: Math.sin(y) * Math.sinh(x) };
const sinMine = { re: Math.sin(y) * Math.cosh(x), im: Math.cos(y) * Math.sinh(x) };
// 教科书 cosh(γL) 与 sinh(γL)，γL = x + jy
const coshT = { re: Math.cosh(x) * Math.cos(y), im: Math.sinh(x) * Math.sin(y) };
const sinhT = { re: Math.sinh(x) * Math.cos(y), im: Math.cosh(x) * Math.sin(y) };

console.log('cos mine vs cosh textbook:', cosMine, coshT);
console.log('sin mine vs sinh textbook:', sinMine, sinhT);
// 关键：cosh(jz)=cos(z)。我的 γL 虚部为 +y，cosh(x+jy)=cosh x cos y + j sinh x sin y
// 而我的 cos = cos(y)cosh(x) + j sin(y)sinh(x) —— 实部相同，虚部相同。应该一致。

const B = cmul({ re: 0, im: Z }, sinMine); // jZ sin
const D = cosMine;
const zin = cdiv(B, D);
const zTextbook = cdiv(cmul({ re: 0, im: Z }, sinhT), coshT);
console.log('Zin mine     :', zin.re.toExponential(3), zin.im.toExponential(3));
console.log('Zin textbook :', zTextbook.re.toExponential(3), zTextbook.im.toExponential(3));
