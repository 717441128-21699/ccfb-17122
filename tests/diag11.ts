// 彻底厘清：链参数标准定义是 [p;U]_in = [cosh γL, Zc sinh γL; sinh/Zc, cosh]·[p;U]_out
// 短路末端 Zin = Zc tanh(γL)。验证我的 j-sin 结构与 sinh 结构的关系。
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

// 教科书 sinh/cosh（γL = x + jy）
const cosh: C = { re: Math.cosh(x) * Math.cos(y), im: Math.sinh(x) * Math.sin(y) };
const sinh: C = { re: Math.sinh(x) * Math.cos(y), im: Math.cosh(x) * Math.sin(y) };
const zTanh = cdiv(cmul({ re: Z, im: 0 }, sinh), cosh);

// diag9 的纯实 tanh 公式
const den = Math.cosh(2 * x) + Math.cos(2 * y);
const z9 = { re: Z * Math.sinh(2 * x) / den, im: Z * Math.sin(2 * y) / den };

console.log('Zc tanh (complex):', zTanh.re.toExponential(3), zTanh.im.toExponential(3));
console.log('diag9 formula     :', z9.re.toExponential(3), z9.im.toExponential(3));

// 我的矩阵结构 B = jZ sin(γL)，D = cos(γL)，Zin = jZ tan(γL)
// sin(x+jy) = sin x cosh y + j cos x sinh y；这里实参是 γL=x+j y
// 即 sin(γL) = sin(x)cosh... 不对，x 是衰减量。直接用复 sin 通用式：
// sin(a+jb) = sin a cosh b + j cos a sinh b，a=x, b=y
const sinG: C = { re: Math.sin(x) * Math.cosh(y), im: Math.cos(x) * Math.sinh(y) };
const cosG: C = { re: Math.cos(x) * Math.cosh(y), im: -Math.sin(x) * Math.sinh(y) };
const zJsin = cdiv(cmul({ re: 0, im: Z }, sinG), cosG);
console.log('jZ tan(complex)   :', zJsin.re.toExponential(3), zJsin.im.toExponential(3));
