// ================= Web Audio 合成 =================
// 笛声 = 基音列(前 5 个泛音) + 气息噪声(带通在基频)
// 吹气力度控制音量、亮度(低通截止)和气声比例
// 贴了笛膜:加一条 2.4kHz 附近的共振气声 + 三次泛音增强 → 脆亮的"笛膜味"

interface Voice {
  update(freq: number, breath: number): void;
  stop(): void;
}

let audioCtx: AudioContext | null = null;
let noiseBuf: AudioBuffer | null = null;

function actx(): AudioContext {
  if (!audioCtx) {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    audioCtx = new AC() as AudioContext;
  }
  const ctx = audioCtx as AudioContext;
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function getNoiseBuf(ctx: AudioContext): AudioBuffer {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function makeVoice(freq: number, breath: number, dimo: boolean): Voice {
  const ctx = actx();
  const t = ctx.currentTime;

  const master = ctx.createGain();
  master.gain.value = 0;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  master.connect(lp);
  lp.connect(ctx.destination);

  // 泛音列
  const partialGain = [1, 0.42, 0.18, 0.08, 0.035];
  const oscs: OscillatorNode[] = [];
  const gains: GainNode[] = [];
  for (let i = 0; i < 5; i++) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq * (i + 1);
    const g = ctx.createGain();
    let gv = partialGain[i];
    if (dimo && i === 2) gv *= 1.8; // 笛膜让三次泛音更冲
    g.gain.value = gv;
    o.connect(g); g.connect(master);
    o.start(t);
    oscs.push(o); gains.push(g);
  }

  // 气息噪声:带通在基频
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuf(ctx);
  noise.loop = true;
  const nbp = ctx.createBiquadFilter();
  nbp.type = 'bandpass';
  nbp.frequency.value = freq;
  nbp.Q.value = 9;
  const ng = ctx.createGain();
  ng.gain.value = 0;
  noise.connect(nbp); nbp.connect(ng); ng.connect(master);
  noise.start(t);

  // 笛膜共振噪声
  let dg: GainNode | null = null;
  let dnoise: AudioBufferSourceNode | null = null;
  if (dimo) {
    dnoise = ctx.createBufferSource();
    dnoise.buffer = getNoiseBuf(ctx);
    dnoise.loop = true;
    const dbp = ctx.createBiquadFilter();
    dbp.type = 'bandpass';
    dbp.frequency.value = 2400;
    dbp.Q.value = 1.4;
    dg = ctx.createGain();
    dg.gain.value = 0;
    dnoise.connect(dbp); dbp.connect(dg); dg.connect(master);
    dnoise.start(t);
  }

  const apply = (f: number, b: number, ramp: number) => {
    const now = ctx.currentTime;
    for (let i = 0; i < oscs.length; i++)
      oscs[i].frequency.setTargetAtTime(f * (i + 1), now, ramp);
    lp.frequency.setTargetAtTime(700 + b * 5200, now, ramp);
    master.gain.setTargetAtTime(0.22 * (0.25 + 0.75 * b), now, ramp);
    ng.gain.setTargetAtTime(0.10 * b * b + 0.015, now, ramp);
    nbp.frequency.setTargetAtTime(f, now, ramp);
    if (dg) dg.gain.setTargetAtTime(0.16 * b, now, ramp);
  };
  apply(freq, breath, 0.06);

  return {
    update(f: number, b: number) { apply(f, b, 0.05); },
    stop() {
      const now = ctx.currentTime;
      master.gain.setTargetAtTime(0, now, 0.08);
      setTimeout(() => {
        for (const o of oscs) o.stop();
        noise.stop();
        if (dnoise) dnoise.stop();
        master.disconnect();
      }, 500);
    },
  };
}

// 参考音(纯音,对比用)
function playReference(freq: number, dur: number): void {
  const ctx = actx();
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.18, t + 0.03);
  g.gain.setValueAtTime(0.18, t + dur - 0.1);
  g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.05);
}
