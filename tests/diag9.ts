// 教科书：e^{jωt} 约定下，均匀管链参数 A=D=cosh(γL), B=Zc sinh(γL), C=sinh(γL)/Zc
// 短路(末端 p=0)输入阻抗 Zin = B/D = Zc tanh(γL)，γ = α + jβ（注意：教科书链参数里 γ 虚部为 +）
// 先验证 tanh 在共振附近的实部符号
const c = 345, rho = 1.2, r = 0.0092, L = 0.5097;
const Zc = (rho * c) / (Math.PI * r * r);
for (const f of [100, 200, 300, 338, 400]) {
  const w = 2 * Math.PI * f;
  const vb = Math.sqrt((2 * 1.84e-5) / (rho * w));
  const alpha = (1.25 * vb) / (r * r);
  const beta = w / c; // 正
  // γL = αL + jβL
  const x = alpha * L, y = beta * L;
  // tanh(x+jy)
  const den = Math.cosh(2 * x) + Math.cos(2 * y);
  const re = Math.sinh(2 * x) / den;
  const im = Math.sin(2 * y) / den;
  console.log(f, 'Hz  tanh γL =', re.toFixed(4), im.toFixed(4),
    ' Zin.re =', (Zc * re).toExponential(2), 'Zin.im =', (Zc * im).toExponential(2));
}
