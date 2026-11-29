"use strict";
// ================= 声学模型 =================
// 竹笛按开口管(两端开口)处理:基频 f = c / (2·L有效)
// L有效 = 管长(吹孔到有效末端) + 吹孔修正 + 末端修正
// 音孔修正:孔越小修正越大(Benade 公式),所以小孔要往吹口挪
// 内径不匀:按截面摄动 δf/f = (1/L)∫(ΔS/S)·cos(2πnx/L)dx,
//   高低两个八度的权重函数不同,所以内径起伏对两个八度影响不一样
// 叉口指法:有效孔下方按闭的孔会加长有效管长(把音拉低)
const C_SOUND = 343000; // 声速 mm/s (20°C)
// 贴胶后的有效孔径
function effDia(h) {
    return Math.max(2, h.dia - h.patches * 0.6);
}
// 距竹头 x mm 处的内半径
function boreRadius(fl, x) {
    let r = fl.def.r0;
    for (const b of fl.bumps) {
        const d = (x - b.center) / b.width;
        r *= 1 + b.amp * Math.exp(-d * d);
    }
    return r;
}
// 音孔末端修正 (Benade): Δ = (壁厚 + 1.6·r孔)·(r管/r孔)²
// 孔越小,修正越大 → 小孔的有效末端更远 → 小孔位置要往吹口方向挪
function holeCorrection(dia, boreDia, wall) {
    const rh = dia / 2, rb = boreDia / 2;
    return (wall + 1.6 * rh) * (rb / rh) * (rb / rh);
}
// 管口(开放端)修正 ≈ 0.61·r
function openEndCorrection(boreDia) {
    return 0.61 * boreDia / 2;
}
function findHole(fl, kind, finger) {
    for (const h of fl.holes) {
        if (h.kind === kind && (kind !== 'finger' || h.finger === finger))
            return h;
    }
    return undefined;
}
// 某指法下的有效管长(mm)。fingering[i]=true 表示指孔 i+1 开着
function effectiveLength(fl, fingering) {
    const blow = findHole(fl, 'blow', 0);
    if (!blow)
        return 0;
    const wall = fl.def.wall;
    // 有效末端:从吹孔往下数第一个开着的指孔;都没有则到管尾
    let endPos = fl.length;
    let endCorr = openEndCorrection(boreRadius(fl, fl.length) * 2);
    for (let i = 6; i >= 1; i--) {
        const h = findHole(fl, 'finger', i);
        if (h && fingering[i - 1]) {
            endPos = h.pos;
            endCorr = holeCorrection(effDia(h), boreRadius(fl, h.pos) * 2, wall);
            // 叉口:有效孔下方紧接着按闭的孔,每个再拖长一截有效管长
            let factor = 0.45;
            for (let j = i - 1; j >= 1 && j >= i - 2; j--) {
                const hj = findHole(fl, 'finger', j);
                if (hj && !fingering[j - 1]) {
                    endCorr += factor * holeCorrection(effDia(hj), boreRadius(fl, hj.pos) * 2, wall);
                    factor *= 0.55;
                }
                else
                    break;
            }
            break;
        }
    }
    const blowCorr = holeCorrection(effDia(blow), boreRadius(fl, blow.pos) * 2, wall);
    return (endPos - blow.pos) + endCorr + blowCorr;
}
// 内径摄动:δf/f = (1/L)∫ σ(x)·cos(2πnx/L)dx, σ = ΔS/S ≈ 2Δr/r
// n=1 基音,n=2 超吹八度 —— 权重不同,所以竹节鼓包对两个八度影响不同
function boreDelta(fl, blowPos, Leff, n) {
    const N = 240;
    let r0 = 0;
    for (let k = 0; k < N; k++) {
        const x = (k + 0.5) / N * Leff;
        r0 += boreRadius(fl, Math.min(blowPos + x, fl.length));
    }
    r0 /= N;
    let sum = 0;
    for (let k = 0; k < N; k++) {
        const x = (k + 0.5) / N * Leff;
        const r = boreRadius(fl, Math.min(blowPos + x, fl.length));
        const sigma = 2 * (r - r0) / r0;
        sum += sigma * Math.cos(2 * Math.PI * n * x / Leff);
    }
    return sum / N;
}
// 综合音高:管长 + 修正 + 内径摄动 + 吹气力度(气息越足音越高)
function computeFreq(fl, fingering, breath) {
    const blow = findHole(fl, 'blow', 0);
    if (!blow)
        return { freq: 0, register: 1, Leff: 0 };
    const Leff = effectiveLength(fl, fingering);
    const register = breath >= 0.72 ? 2 : 1;
    const delta = boreDelta(fl, blow.pos, Leff, register);
    const neutral = register === 2 ? 0.85 : 0.5;
    const cents = (breath - neutral) * 40; // 气息偏离中性点,最多 ±20 音分左右
    const freq = register * C_SOUND / (2 * Leff) * (1 + delta) * Math.pow(2, cents / 1200);
    return { freq, register, Leff };
}
// 频率 → 十二平均律音名
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function freqToNote(freq) {
    const midi = 69 + 12 * Math.log2(freq / 440);
    const round = Math.round(midi);
    const name = NOTE_NAMES[((round % 12) + 12) % 12] + (Math.floor(round / 12) - 1);
    return { name, cents: Math.round((midi - round) * 100) };
}
// ================= 竹料与调门 =================
// 五种竹子、三种调门,内径起伏各不相同(师傅编的料)
const BAMBOOS = [
    {
        id: 'zizhu', name: '老紫竹', keyName: 'D调曲笛', solFreq: 220.0,
        length: 860, wall: 5.2, r0: 8.4,
        bumps: [
            { center: 280, width: 70, amp: 0.02 },
            { center: 560, width: 90, amp: -0.025 },
            { center: 740, width: 45, amp: 0.018 },
        ],
        desc: '竹龄五年的紫竹,壁厚节密,音色沉。中段略细,近尾稍鼓。',
    },
    {
        id: 'kuzhu', name: '苦竹', keyName: 'F调中音笛', solFreq: 261.63,
        length: 735, wall: 4.6, r0: 7.6,
        bumps: [
            { center: 200, width: 60, amp: -0.018 },
            { center: 480, width: 70, amp: 0.022 },
            { center: 650, width: 50, amp: -0.015 },
        ],
        desc: '节平壁匀,做笛子的家常料,音域中庸,好上手。',
    },
    {
        id: 'xiangfei', name: '湘妃竹', keyName: 'G调梆笛', solFreq: 293.66,
        length: 650, wall: 4.0, r0: 6.6,
        bumps: [
            { center: 150, width: 50, amp: 0.018 },
            { center: 380, width: 60, amp: -0.022 },
            { center: 540, width: 40, amp: 0.02 },
        ],
        desc: '斑竹一枝千滴泪。管细音亮,北曲梆子戏的路子。',
    },
    {
        id: 'fengyan', name: '凤眼竹', keyName: 'G调梆笛', solFreq: 293.66,
        length: 640, wall: 4.4, r0: 7.0,
        bumps: [
            { center: 120, width: 40, amp: -0.024 },
            { center: 300, width: 55, amp: 0.026 },
            { center: 470, width: 65, amp: -0.022 },
            { center: 580, width: 35, amp: 0.015 },
        ],
        desc: '花纹好看,内膛却七上八下。老师傅说:这根做好了才算出师。',
    },
    {
        id: 'nenzhu', name: '嫩苦竹', keyName: 'F调中音笛', solFreq: 261.63,
        length: 720, wall: 3.4, r0: 7.4,
        bumps: [
            { center: 260, width: 80, amp: 0.024 },
            { center: 520, width: 60, amp: -0.024 },
        ],
        desc: '壁薄,好钻但吃不得蛮力。便宜,练手用。',
    },
];
const NOTES = [
    { name: '5', semis: 0, fingering: [false, false, false, false, false, false], fork: false },
    { name: '6', semis: 2, fingering: [true, false, false, false, false, false], fork: false },
    { name: '7', semis: 4, fingering: [true, true, false, false, false, false], fork: false },
    { name: '1', semis: 5, fingering: [true, true, true, false, false, false], fork: false },
    { name: '2', semis: 7, fingering: [true, true, true, true, false, false], fork: false },
    { name: '3', semis: 9, fingering: [true, true, true, true, true, false], fork: false },
    { name: '4', semis: 10, fingering: [true, true, true, true, false, true], fork: true },
    { name: '#4', semis: 11, fingering: [true, true, true, true, true, true], fork: false },
];
function targetFreq(def, note, register) {
    return def.solFreq * Math.pow(2, note.semis / 12) * (register === 2 ? 2 : 1);
}
const REQUIRED = [
    { note: NOTES[0], register: 1 },
    { note: NOTES[1], register: 1 },
    { note: NOTES[2], register: 1 },
    { note: NOTES[3], register: 1 },
    { note: NOTES[4], register: 1 },
    { note: NOTES[5], register: 1 },
    { note: NOTES[6], register: 1 },
    { note: NOTES[0], register: 2 },
    { note: NOTES[1], register: 2 },
    { note: NOTES[2], register: 2 },
    { note: NOTES[3], register: 2 },
    { note: NOTES[4], register: 2 },
    { note: NOTES[5], register: 2 },
];
// ================= Web Audio 合成 =================
// 笛声 = 基音列(前 5 个泛音) + 气息噪声(带通在基频)
// 吹气力度控制音量、亮度(低通截止)和气声比例
// 贴了笛膜:加一条 2.4kHz 附近的共振气声 + 三次泛音增强 → 脆亮的"笛膜味"
let audioCtx = null;
let noiseBuf = null;
function actx() {
    if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AC();
    }
    const ctx = audioCtx;
    if (ctx.state === 'suspended')
        ctx.resume();
    return ctx;
}
function getNoiseBuf(ctx) {
    if (!noiseBuf) {
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++)
            d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
}
function makeVoice(freq, breath, dimo) {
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
    const oscs = [];
    const gains = [];
    for (let i = 0; i < 5; i++) {
        const o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = freq * (i + 1);
        const g = ctx.createGain();
        let gv = partialGain[i];
        if (dimo && i === 2)
            gv *= 1.8; // 笛膜让三次泛音更冲
        g.gain.value = gv;
        o.connect(g);
        g.connect(master);
        o.start(t);
        oscs.push(o);
        gains.push(g);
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
    noise.connect(nbp);
    nbp.connect(ng);
    ng.connect(master);
    noise.start(t);
    // 笛膜共振噪声
    let dg = null;
    let dnoise = null;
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
        dnoise.connect(dbp);
        dbp.connect(dg);
        dg.connect(master);
        dnoise.start(t);
    }
    const apply = (f, b, ramp) => {
        const now = ctx.currentTime;
        for (let i = 0; i < oscs.length; i++)
            oscs[i].frequency.setTargetAtTime(f * (i + 1), now, ramp);
        lp.frequency.setTargetAtTime(700 + b * 5200, now, ramp);
        master.gain.setTargetAtTime(0.22 * (0.25 + 0.75 * b), now, ramp);
        ng.gain.setTargetAtTime(0.10 * b * b + 0.015, now, ramp);
        nbp.frequency.setTargetAtTime(f, now, ramp);
        if (dg)
            dg.gain.setTargetAtTime(0.16 * b, now, ramp);
    };
    apply(freq, breath, 0.06);
    return {
        update(f, b) { apply(f, b, 0.05); },
        stop() {
            const now = ctx.currentTime;
            master.gain.setTargetAtTime(0, now, 0.08);
            setTimeout(() => {
                for (const o of oscs)
                    o.stop();
                noise.stop();
                if (dnoise)
                    dnoise.stop();
                master.disconnect();
            }, 500);
        },
    };
}
// 参考音(纯音,对比用)
function playReference(freq, dur) {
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
    o.connect(g);
    g.connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
}
// ================= 界面与游戏逻辑 =================
const G = {
    flute: null,
    stats: { drills: 0, enlarges: 0, patches: 0, saws: 0, reams: 0, bamboos: 0 },
    dimo: false,
    tool: 'probe', // probe | saw | drillBlow | drillMem | drillFinger | enlarge | patch
    drillFinger: 1, // drillFinger 工具要钻的孔号
    bit: 5, // 钻头直径 mm
    fingering: [false, false, false, false, false, false],
    preset: -1,
    breath: 0.5,
    voice: null,
    measured: [], // 已测内径的位置
    pendingSaw: -1,
    best: 0,
    log: [],
};
function $(id) { return document.getElementById(id); }
function say(msg) {
    G.log.unshift(msg);
    if (G.log.length > 9)
        G.log.pop();
    const el = document.getElementById('logList');
    if (el)
        renderLogInto(el);
}
function renderLogInto(el) {
    el.innerHTML = G.log.map(m => `<div class="logline">· ${m}</div>`).join('');
}
// ---------------- SVG ----------------
const SVG_W = 920, SVG_H = 150, MARGIN = 26, TUBE_Y = 72, TUBE_H = 27;
function fluteScale(fl) { return (SVG_W - 2 * MARGIN) / fl.length; }
const FINGER_LABEL = ['', '一', '二', '三', '四', '五', '六'];
function svgFlute(fl) {
    const k = fluteScale(fl);
    let s = `<svg viewBox="0 0 ${SVG_W} ${SVG_H}" id="fluteSvg" class="flute">`;
    // 管身
    s += `<rect x="${MARGIN}" y="${TUBE_Y - TUBE_H}" width="${fl.length * k}" height="${TUBE_H * 2}" rx="14" class="tube"/>`;
    // 竹节(装饰)
    for (let nx = 95; nx < fl.length - 50; nx += 175) {
        s += `<line x1="${MARGIN + nx * k}" y1="${TUBE_Y - TUBE_H}" x2="${MARGIN + nx * k}" y2="${TUBE_Y + TUBE_H}" class="node"/>`;
    }
    // 头尾标注
    s += `<text x="${MARGIN}" y="${TUBE_Y - TUBE_H - 10}" class="cap">竹头(死端)</text>`;
    s += `<text x="${MARGIN + fl.length * k}" y="${TUBE_Y - TUBE_H - 10}" class="cap" text-anchor="end">管尾 ${fl.length}mm</text>`;
    // 刻度(每 100mm)
    for (let mx = 100; mx < fl.length; mx += 100) {
        s += `<line x1="${MARGIN + mx * k}" y1="${TUBE_Y + TUBE_H + 4}" x2="${MARGIN + mx * k}" y2="${TUBE_Y + TUBE_H + 10}" class="tick"/>`;
        s += `<text x="${MARGIN + mx * k}" y="${TUBE_Y + TUBE_H + 22}" class="ticklabel" text-anchor="middle">${mx}</text>`;
    }
    // 孔
    for (const h of fl.holes) {
        const cx = MARGIN + h.pos * k;
        const bore = boreRadius(fl, h.pos) * 2;
        const rx = Math.max(3.5, (effDia(h) / 2) * k);
        const ry = Math.max(3, TUBE_H * 0.66 * Math.min(1, effDia(h) / bore));
        let cls = 'hole', label = '';
        if (h.kind === 'blow') {
            cls = 'hole blow';
            label = '吹';
        }
        else if (h.kind === 'mem') {
            cls = G.dimo ? 'hole mem dimo' : 'hole mem';
            label = '膜';
        }
        else {
            label = FINGER_LABEL[h.finger];
        }
        s += `<ellipse cx="${cx}" cy="${TUBE_Y}" rx="${rx}" ry="${ry}" class="${cls}"/>`;
        s += `<text x="${cx}" y="${TUBE_Y + TUBE_H + 34}" class="holelabel" text-anchor="middle">${label}${h.dia.toFixed(1)}${h.patches ? ' 胶' + h.patches : ''}</text>`;
        if (h.patches) {
            s += `<rect x="${cx - rx - 2}" y="${TUBE_Y - 3}" width="${2 * rx + 4}" height="6" class="tape"/>`;
        }
    }
    // 待确认的锯线
    if (G.pendingSaw > 0) {
        s += `<line x1="${MARGIN + G.pendingSaw * k}" y1="${TUBE_Y - TUBE_H - 6}" x2="${MARGIN + G.pendingSaw * k}" y2="${TUBE_Y + TUBE_H + 6}" class="sawline"/>`;
    }
    s += `<g id="ghost"></g>`;
    s += `</svg>`;
    return s;
}
// 内径剖面图:只画测过的点
function svgProfile(fl) {
    const W = SVG_W, H = 96, k = fluteScale(fl);
    const rmin = fl.def.r0 * 0.86, rmax = fl.def.r0 * 1.14;
    const yOf = (r) => 10 + (1 - (r - rmin) / (rmax - rmin)) * (H - 30);
    let s = `<svg viewBox="0 0 ${W} ${H}" class="profile">`;
    s += `<text x="4" y="14" class="cap">内径剖面(用「探内径」点管身测量)</text>`;
    const pts = G.measured.slice().sort((a, b) => a - b);
    if (pts.length >= 2) {
        const path = pts.map((x, i) => {
            const r = boreRadius(fl, x);
            return `${i ? 'L' : 'M'}${(MARGIN + x * k).toFixed(1)},${yOf(r).toFixed(1)}`;
        }).join(' ');
        s += `<path d="${path}" class="profileline"/>`;
    }
    for (const x of pts) {
        const r = boreRadius(fl, x);
        s += `<circle cx="${MARGIN + x * k}" cy="${yOf(r)}" r="3" class="probedot"/>`;
        s += `<text x="${MARGIN + x * k}" y="${H - 4}" class="ticklabel" text-anchor="middle">∅${(r * 2).toFixed(1)}</text>`;
    }
    s += `</svg>`;
    return s;
}
// ---------------- 状态栏 ----------------
function renderStatus() {
    const fl = G.flute;
    const mat = materialScore();
    $('status').innerHTML = fl
        ? `<b>${fl.def.name}</b> · ${fl.def.keyName} · 筒音目标 ${fl.def.solFreq.toFixed(1)}Hz · 用料分约 ${mat} · 最佳成绩 ${G.best || '—'}`
        : `还没选竹子 · 最佳成绩 ${G.best || '—'}`;
}
function materialScore() {
    const s = G.stats;
    return Math.max(0, Math.round(100 - 25 * (s.bamboos - 1) - 4 * s.patches - 3 * s.reams - 2 * s.saws - 1 * s.enlarges - 0.5 * s.drills));
}
// ---------------- 页 1:选竹 · 测量 ----------------
function renderSelect() {
    const pg = $('page-select');
    let html = `<div class="panel"><h2>选一根竹子</h2>
    <p class="hint">师傅从料堆里翻出这几根。先看长度、壁厚和调门对不对得上,内膛的虚实要选中以后用探子量。料只有三根富余,做废一根少一根。</p>
    <div class="cards">`;
    for (const def of BAMBOOS) {
        const cur = G.flute && G.flute.def.id === def.id;
        html += `<div class="card${cur ? ' cur' : ''}">
      <h3>${def.name} <span class="key">${def.keyName}</span></h3>
      <div class="dims">长 ${def.length}mm · 壁厚 ${def.wall}mm · 内径约 ∅${(def.r0 * 2).toFixed(1)}mm</div>
      <p>${def.desc}</p>
      <div class="dimosvg">${miniTube(def)}</div>
      <button data-bamboo="${def.id}" ${cur ? 'disabled' : ''}>${cur ? '正在做这根' : '选这根'}</button>
    </div>`;
    }
    html += `</div><p class="hint">已用竹子 ${G.stats.bamboos} 根(每多用一根,用料分 -25)。</p></div>`;
    pg.innerHTML = html;
    pg.querySelectorAll('button[data-bamboo]').forEach(b => {
        b.addEventListener('click', () => chooseBamboo(b.dataset.bamboo));
    });
}
function miniTube(def) {
    const k = 300 / def.length;
    let s = `<svg viewBox="0 0 320 34" class="mini">`;
    s += `<rect x="8" y="8" width="${def.length * k}" height="18" rx="9" class="tube"/>`;
    for (let nx = 95; nx < def.length - 50; nx += 175) {
        s += `<line x1="${8 + nx * k}" y1="8" x2="${8 + nx * k}" y2="26" class="node"/>`;
    }
    s += `</svg>`;
    return s;
}
function chooseBamboo(id) {
    const def = BAMBOOS.find(d => d.id === id);
    if (!def)
        return;
    if (G.flute && G.flute.holes.length > 0) {
        say(`「${G.flute.def.name}」做废了,换一根。`);
    }
    G.flute = { def, length: def.length, holes: [], bumps: def.bumps.map(b => (Object.assign({}, b))) };
    G.stats.bamboos++;
    G.dimo = false;
    G.measured = [];
    G.pendingSaw = -1;
    G.preset = -1;
    G.fingering = [false, false, false, false, false, false];
    say(`选了「${def.name}」(${def.keyName})。先量内径,再定吹孔。`);
    renderAll();
    showPage('drill');
}
// ---------------- 页 2:开孔 · 加工 ----------------
const BITS = [3, 4, 5, 6, 7, 8, 9, 10, 11];
function renderDrill() {
    const pg = $('page-drill');
    const fl = G.flute;
    if (!fl) {
        pg.innerHTML = `<div class="panel"><p class="hint">还没选竹子,先去「选竹 · 测量」。</p></div>`;
        return;
    }
    pg.innerHTML = `
    <div class="cols">
      <div class="col-main">
        <div class="panel">${svgFlute(fl)}</div>
        <div class="panel">${svgProfile(fl)}</div>
        <div class="panel"><h3>师傅说</h3><div id="logList"></div></div>
      </div>
      <div class="col-side">
        <div class="panel"><h3>工具</h3><div id="tools" class="btncol"></div>
          <p class="hint">工序:探内径 → 铰膛 → 钻吹孔 → 锯管尾定筒音 → 从孔一到孔六逐个开(先钻小,边吹边扩)。</p></div>
        <div class="panel"><h3>钻头 ∅mm</h3><div id="bits" class="btnrow"></div></div>
        <div class="panel"><h3>已开的孔</h3><div id="holeList"></div></div>
      </div>
    </div>`;
    renderLogInto($('logList'));
    renderTools();
    renderBits();
    renderHoleList();
    attachSvgHandlers();
}
function renderTools() {
    const fl = G.flute;
    const tools = [
        { id: 'probe', label: '探内径(点管身)', show: true },
        { id: 'ream', label: '铰膛修内径(点鼓包处)', show: true },
        { id: 'saw', label: '锯管尾(点下锯处)', show: true },
        { id: 'drillBlow', label: '钻吹孔', show: !findHole(fl, 'blow', 0) },
        { id: 'drillMem', label: '钻膜孔', show: !findHole(fl, 'mem', 0) },
    ];
    for (let k = 6; k >= 1; k--) {
        if (!findHole(fl, 'finger', k)) {
            tools.push({ id: 'drillFinger' + k, label: `钻指孔${FINGER_LABEL[k]}`, show: true });
        }
    }
    tools.push({ id: 'enlarge', label: '扩孔 +0.5mm(点孔)', show: fl.holes.length > 0 });
    tools.push({ id: 'patch', label: '贴胶补孔(点孔)', show: fl.holes.length > 0 });
    $('tools').innerHTML = tools.filter(t => t.show).map(t => `<button data-tool="${t.id}" class="${G.tool === t.id || (t.id.startsWith('drillFinger') && G.tool === 'drillFinger' && G.drillFinger === +t.id.slice(11)) ? 'on' : ''}">${t.label}</button>`).join('') + (G.pendingSaw > 0 ? `<button id="confirmSaw" class="danger">确认在 ${G.pendingSaw}mm 处锯断!</button>` : '');
    $('tools').querySelectorAll('button[data-tool]').forEach(b => {
        b.addEventListener('click', () => {
            const id = b.dataset.tool;
            if (id.startsWith('drillFinger')) {
                G.tool = 'drillFinger';
                G.drillFinger = +id.slice(11);
            }
            else {
                G.tool = id;
            }
            renderTools();
        });
    });
    const cs = $('confirmSaw');
    if (cs)
        cs.addEventListener('click', doSaw);
}
function renderBits() {
    $('bits').innerHTML = BITS.map(d => `<button data-bit="${d}" class="${G.bit === d ? 'on' : ''}">${d}</button>`).join('');
    $('bits').querySelectorAll('button').forEach(b => {
        b.addEventListener('click', () => { G.bit = +b.dataset.bit; renderBits(); });
    });
}
function renderHoleList() {
    const fl = G.flute;
    const el = $('holeList');
    if (!fl.holes.length) {
        el.innerHTML = '<p class="hint">一个孔都还没开。</p>';
        return;
    }
    const sorted = fl.holes.slice().sort((a, b) => a.pos - b.pos);
    el.innerHTML = '<table class="holes"><tr><th>孔</th><th>位置</th><th>孔径</th><th>有效</th></tr>' +
        sorted.map(h => {
            const name = h.kind === 'blow' ? '吹孔' : h.kind === 'mem' ? '膜孔' : '指孔' + FINGER_LABEL[h.finger];
            return `<tr><td>${name}</td><td>${h.pos.toFixed(0)}mm</td><td>${h.dia.toFixed(1)}</td><td>${effDia(h).toFixed(1)}${h.patches ? '(胶' + h.patches + ')' : ''}</td></tr>`;
        }).join('') + '</table>';
}
function svgXToMm(evt) {
    const fl = G.flute;
    const svg = $('fluteSvg');
    const r = svg.getBoundingClientRect();
    const xmm = ((evt.clientX - r.left) / r.width * SVG_W - MARGIN) / fluteScale(fl);
    return Math.round(xmm * 2) / 2;
}
function attachSvgHandlers() {
    const svg = $('fluteSvg');
    svg.addEventListener('click', (evt) => {
        const fl = G.flute;
        const x = svgXToMm(evt);
        if (x < 0 || x > fl.length)
            return;
        switch (G.tool) {
            case 'probe':
                doProbe(x);
                break;
            case 'ream':
                doReam(x);
                break;
            case 'saw':
                armSaw(x);
                break;
            case 'drillBlow':
                doDrill('blow', 0, x);
                break;
            case 'drillMem':
                doDrill('mem', 0, x);
                break;
            case 'drillFinger':
                doDrill('finger', G.drillFinger, x);
                break;
            case 'enlarge':
                doEnlarge(x);
                break;
            case 'patch':
                doPatch(x);
                break;
        }
    });
    svg.addEventListener('mousemove', (evt) => {
        const fl = G.flute;
        const x = svgXToMm(evt);
        const ghost = $('ghost');
        if (!ghost)
            return;
        if (x < 0 || x > fl.length || !G.tool.startsWith('drill')) {
            ghost.innerHTML = '';
            return;
        }
        const k = fluteScale(fl);
        const rx = Math.max(3.5, (G.bit / 2) * k);
        ghost.innerHTML = `<ellipse cx="${MARGIN + x * k}" cy="${TUBE_Y}" rx="${rx}" ry="9" class="ghosthole"/>`;
    });
}
function doProbe(x) {
    const fl = G.flute;
    const rx = Math.round(x / 5) * 5;
    if (!G.measured.includes(rx))
        G.measured.push(rx);
    const d = boreRadius(fl, rx) * 2;
    say(`探子到 ${rx}mm:内径 ∅${d.toFixed(1)}mm。`);
    renderDrill();
}
// 铰膛:把附近的内径鼓包铰掉一些;铰在匀处反而会铰出坑
function doReam(x) {
    const fl = G.flute;
    let best = null, bd = 70;
    for (const b of fl.bumps) {
        const d = Math.abs(b.center - x);
        if (d < bd && Math.abs(b.amp) > 0.004) {
            bd = d;
            best = b;
        }
    }
    if (best) {
        best.amp *= 0.5;
        G.stats.reams++;
        say(`在 ${best.center.toFixed(0)}mm 附近铰了一刀,内膛平了些(还剩 ${(Math.abs(best.amp) * 100).toFixed(1)}% 起伏)。`);
    }
    else {
        fl.bumps.push({ center: x, width: 35, amp: -0.012 });
        G.stats.reams++;
        say(`这儿内膛本来是匀的,铰出一个坑来。师傅直摇头。`);
    }
    renderAll();
}
function armSaw(x) {
    const fl = G.flute;
    const lowest = Math.max(0, ...fl.holes.map(h => h.pos));
    if (x < lowest + 20) {
        say('锯子不能落在孔上,往管尾挪。');
        return;
    }
    if (x >= fl.length - 5) {
        say('这儿已经是管尾了。');
        return;
    }
    if (x < 200) {
        say('锯这么短就成哨子了,再想想。');
        return;
    }
    G.pendingSaw = Math.round(x);
    say(`在 ${G.pendingSaw}mm 处下锯?锯了可接不回去。`);
    renderDrill();
}
function doSaw() {
    const fl = G.flute;
    if (G.pendingSaw <= 0)
        return;
    const removed = fl.length - G.pendingSaw;
    fl.length = G.pendingSaw;
    G.stats.saws++;
    G.pendingSaw = -1;
    say(`锯掉 ${removed}mm。筒音应该高了一些,去吹吹看。`);
    renderAll();
}
function drillCheck(fl, kind, finger, x) {
    if (x < 20 || x > fl.length - 12)
        return '太靠边了,管子要裂。';
    for (const h of fl.holes) {
        if (Math.abs(h.pos - x) < 14)
            return '离别的孔太近,竹子吃不住。';
    }
    if (kind === 'mem') {
        const blow = findHole(fl, 'blow', 0);
        if (blow && x < blow.pos + 15)
            return '膜孔要在吹孔往管尾方向。';
    }
    if (kind === 'finger') {
        const blow = findHole(fl, 'blow', 0);
        if (blow && x < blow.pos + 20)
            return '指孔要在吹孔往管尾方向。';
        for (let j = 1; j <= 6; j++) {
            const hj = findHole(fl, 'finger', j);
            if (!hj)
                continue;
            if (j > finger && x > hj.pos - 12)
                return `指孔${FINGER_LABEL[finger]}要在指孔${FINGER_LABEL[j]}靠管尾一侧。`;
            if (j < finger && x < hj.pos + 12)
                return `指孔${FINGER_LABEL[finger]}要在指孔${FINGER_LABEL[j]}靠吹孔一侧。`;
        }
    }
    return null;
}
function doDrill(kind, finger, x) {
    const fl = G.flute;
    const err = drillCheck(fl, kind, finger, x);
    if (err) {
        say(err);
        return;
    }
    fl.holes.push({ kind, finger, pos: x, dia: G.bit, patches: 0 });
    G.stats.drills++;
    const name = kind === 'blow' ? '吹孔' : kind === 'mem' ? '膜孔' : '指孔' + FINGER_LABEL[finger];
    say(`${name}开在 ${x.toFixed(0)}mm,∅${G.bit}mm。钻小了能扩,钻大了只能贴胶。`);
    renderAll();
}
function holeNear(x) {
    const fl = G.flute;
    let best, bd = 12;
    for (const h of fl.holes) {
        const d = Math.abs(h.pos - x);
        if (d < bd) {
            bd = d;
            best = h;
        }
    }
    return best;
}
function doEnlarge(x) {
    const h = holeNear(x);
    if (!h) {
        say('点到孔上才能扩。');
        return;
    }
    if (h.dia >= 12) {
        say('孔已经够大了,再扩就漏风了。');
        return;
    }
    h.dia = Math.min(12, h.dia + 0.5);
    G.stats.enlarges++;
    say(`扩到 ∅${h.dia.toFixed(1)}mm,音会高一点。`);
    renderAll();
}
function doPatch(x) {
    const h = holeNear(x);
    if (!h) {
        say('点到孔上才能贴胶。');
        return;
    }
    if (h.patches >= 2) {
        say('胶贴太厚,音就闷死了。');
        return;
    }
    h.patches++;
    G.stats.patches++;
    say(`贴了一层胶,有效孔径 ${effDia(h).toFixed(1)}mm,音会低一点。师傅皱了皱眉。`);
    renderAll();
}
// ---------------- 页 3:吹奏 · 调音 ----------------
function renderPlay() {
    const pg = $('page-play');
    const fl = G.flute;
    if (!fl) {
        pg.innerHTML = `<div class="panel"><p class="hint">还没选竹子,先去「选竹 · 测量」。</p></div>`;
        return;
    }
    pg.innerHTML = `
    <div class="cols">
      <div class="col-main">
        <div class="panel">
          <h3>指法(筒音作 5)</h3>
          <div id="presets" class="btnrow"></div>
          <div id="holeBtns" class="fingering"></div>
        </div>
        <div class="panel">
          <h3>吹气</h3>
          <div class="breathrow">
            <input type="range" id="breath" min="5" max="100" value="${Math.round(G.breath * 100)}">
            <span id="breathVal"></span>
          </div>
          <div class="breathmark">气息到 72 以上超吹高八度</div>
          <div class="btnrow">
            <button id="blowBtn" class="big">按住吹奏</button>
            <button id="refBtn">听目标音</button>
            <label class="dimolabel"><input type="checkbox" id="dimo" ${G.dimo ? 'checked' : ''}> 贴笛膜</label>
          </div>
        </div>
        <div class="panel tuner">
          <div class="tunertop">
            <div id="tNote" class="tnote">--</div>
            <div id="tCents" class="tcents"></div>
          </div>
          <div class="tbar"><div class="tzero"></div><div id="tNeedle" class="tneedle"></div></div>
          <div id="tInfo" class="tinfo"></div>
        </div>
      </div>
      <div class="col-side">
        <div class="panel">${svgFlute(fl)}</div>
        <div class="panel"><h3>师傅说</h3><div id="logList"></div></div>
      </div>
    </div>`;
    renderLogInto($('logList'));
    renderPresets();
    renderHoleBtns();
    attachPlayHandlers();
    updateTuner();
}
function renderPresets() {
    $('presets').innerHTML = NOTES.map((n, i) => `<button data-preset="${i}" class="${G.preset === i ? 'on' : ''}">${n.fork ? '叉口' : ''}${n.name}</button>`).join('');
    $('presets').querySelectorAll('button').forEach(b => {
        b.addEventListener('click', () => {
            const i = +b.dataset.preset;
            G.preset = i;
            G.fingering = NOTES[i].fingering.slice();
            renderPresets();
            renderHoleBtns();
            updateTuner();
        });
    });
}
function renderHoleBtns() {
    // 从上到下:孔六 → 孔一
    let html = '';
    for (let k = 6; k >= 1; k--) {
        const open = G.fingering[k - 1];
        html += `<button data-hole="${k}" class="fhole ${open ? 'open' : 'closed'}">${open ? '○' : '●'}<span>${FINGER_LABEL[k]}</span></button>`;
    }
    $('holeBtns').innerHTML = html;
    $('holeBtns').querySelectorAll('button').forEach(b => {
        b.addEventListener('click', () => {
            const k = +b.dataset.hole;
            G.fingering[k - 1] = !G.fingering[k - 1];
            G.preset = -1;
            renderPresets();
            renderHoleBtns();
            updateTuner();
        });
    });
}
function currentTarget() {
    const fl = G.flute;
    if (!fl || G.preset < 0)
        return null;
    const reg = G.breath >= 0.72 ? 2 : 1;
    const n = NOTES[G.preset];
    return {
        freq: targetFreq(fl.def, n, reg),
        label: (reg === 2 ? '高音' : '低音') + n.name,
    };
}
function attachPlayHandlers() {
    const breathEl = $('breath');
    breathEl.addEventListener('input', () => {
        G.breath = +breathEl.value / 100;
        updateTuner();
    });
    const blow = $('blowBtn');
    const start = (evt) => { evt.preventDefault(); startBlow(); };
    const stop = () => stopBlow();
    blow.addEventListener('pointerdown', start);
    blow.addEventListener('pointerup', stop);
    blow.addEventListener('pointerleave', stop);
    $('refBtn').addEventListener('click', () => {
        const t = currentTarget();
        const fl = G.flute;
        playReference(t ? t.freq : fl.def.solFreq, 0.9);
    });
    const dimoEl = $('dimo');
    if (!findHole(G.flute, 'mem', 0)) {
        dimoEl.disabled = true;
        dimoEl.parentElement.title = '还没钻膜孔';
    }
    dimoEl.addEventListener('change', () => {
        G.dimo = dimoEl.checked;
        say(G.dimo ? '贴上笛膜,声音一下子脆了。' : '揭了笛膜,声音发闷,像箫。');
        updateTuner();
    });
}
function startBlow() {
    const fl = G.flute;
    if (!fl)
        return;
    if (!findHole(fl, 'blow', 0)) {
        say('还没钻吹孔,吹不响。');
        return;
    }
    if (G.voice)
        return;
    const p = computeFreq(fl, G.fingering, G.breath);
    G.voice = makeVoice(p.freq, G.breath, G.dimo);
}
function stopBlow() {
    if (G.voice) {
        G.voice.stop();
        G.voice = null;
    }
}
function updateTuner() {
    const fl = G.flute;
    if (!fl || !document.getElementById('tNote'))
        return;
    $('breathVal').textContent = Math.round(G.breath * 100) + (G.breath >= 0.72 ? ' 超吹' : '');
    const p = computeFreq(fl, G.fingering, G.breath);
    if (G.voice && p.freq > 0)
        G.voice.update(p.freq, G.breath);
    const noteEl = $('tNote'), centsEl = $('tCents'), needle = $('tNeedle'), info = $('tInfo');
    if (p.freq <= 0) {
        noteEl.textContent = '--';
        centsEl.textContent = '';
        info.textContent = '先钻吹孔。';
        return;
    }
    const tgt = currentTarget();
    const nn = freqToNote(p.freq);
    let cents;
    if (tgt) {
        cents = 1200 * Math.log2(p.freq / tgt.freq);
        noteEl.textContent = tgt.label;
        centsEl.textContent = `${cents >= 0 ? '+' : ''}${cents.toFixed(1)} 音分`;
        centsEl.className = 'tcents ' + (Math.abs(cents) <= 6 ? 'good' : Math.abs(cents) <= 20 ? 'ok' : 'bad');
        info.textContent = `目标 ${tgt.freq.toFixed(1)}Hz · 实测 ${p.freq.toFixed(1)}Hz (${nn.name}) · 有效管长 ${p.Leff.toFixed(0)}mm`;
    }
    else {
        cents = nn.cents;
        noteEl.textContent = nn.name;
        centsEl.textContent = `${nn.cents >= 0 ? '+' : ''}${nn.cents} 音分`;
        centsEl.className = 'tcents ' + (Math.abs(nn.cents) <= 6 ? 'good' : Math.abs(nn.cents) <= 20 ? 'ok' : 'bad');
        info.textContent = `实测 ${p.freq.toFixed(1)}Hz · 有效管长 ${p.Leff.toFixed(0)}mm · 选个指法可对目标`;
    }
    const clamped = Math.max(-50, Math.min(50, cents));
    needle.style.left = `calc(${50 + clamped}% - 2px)`;
    needle.className = 'tneedle ' + (Math.abs(cents) <= 6 ? 'good' : Math.abs(cents) <= 20 ? 'ok' : 'bad');
}
// ---------------- 页 4:师傅评分 ----------------
function renderScore() {
    const pg = $('page-score');
    const fl = G.flute;
    if (!fl) {
        pg.innerHTML = `<div class="panel"><p class="hint">还没选竹子,先去「选竹 · 测量」。</p></div>`;
        return;
    }
    pg.innerHTML = `
    <div class="panel">
      <h2>请师傅验收</h2>
      <p class="hint">师傅会按固定气息把十三个音各吹一遍:低音 5 6 7 1 2 3、叉口 4,高音 5 6 7 1 2 3。
      每个音和目标比对音分,再算上你用掉的竹料和笛膜。想好了再交,成绩取最高的一次。</p>
      <button id="acceptBtn" class="big">交活验收</button>
      <div id="scoreOut"></div>
    </div>`;
    $('acceptBtn').addEventListener('click', accept);
}
function accept() {
    const fl = G.flute;
    const out = $('scoreOut');
    const missing = [];
    if (!findHole(fl, 'blow', 0))
        missing.push('吹孔');
    if (!findHole(fl, 'mem', 0))
        missing.push('膜孔');
    for (let k = 1; k <= 6; k++)
        if (!findHole(fl, 'finger', k))
            missing.push('指孔' + FINGER_LABEL[k]);
    if (missing.length) {
        out.innerHTML = `<p class="bad">师傅把管子掂了掂:「${missing.join('、')}都还没开,交的什么活?」</p>`;
        return;
    }
    const rows = [];
    for (const r of REQUIRED) {
        const breath = r.register === 2 ? 0.85 : 0.5;
        const p = computeFreq(fl, r.note.fingering, breath);
        const tgt = targetFreq(fl.def, r.note, r.register);
        const cents = 1200 * Math.log2(p.freq / tgt);
        const pts = Math.abs(cents) <= 6 ? 100 : Math.max(0, 100 - (Math.abs(cents) - 6) * 6);
        rows.push({ label: (r.register === 2 ? '高音' : '低音') + (r.note.fork ? '叉口' : '') + r.note.name, cents, pts });
    }
    const acc = rows.reduce((s, r) => s + r.pts, 0) / rows.length;
    const mat = materialScore();
    const timbre = G.dimo ? 100 : 45;
    const total = Math.round(0.72 * acc + 0.18 * mat + 0.10 * timbre);
    if (total > G.best)
        G.best = total;
    let worst = rows[0];
    for (const r of rows)
        if (r.pts < worst.pts)
            worst = r;
    let rank, comment;
    if (total >= 90) {
        rank = '出师';
        comment = '师傅接过笛子吹了一段,没说话,把烟袋锅在鞋底磕了磕:「明天起,你坐里屋那张凳子。」';
    }
    else if (total >= 78) {
        rank = '能卖钱';
        comment = '「音准立住了,料也没糟蹋多少。拿到集上,有人要。」';
    }
    else if (total >= 62) {
        rank = '及格';
        comment = '「勉强能听。回去把音分表抄十遍,想想差在哪。」';
    }
    else {
        rank = '回炉';
        comment = '师傅听了一个音就放下了:「这音准,杀鸡呢?料钱从你工钱里扣。」';
    }
    if (Math.abs(worst.cents) > 15) {
        comment += ` 最差的是${worst.label},偏了 ${worst.cents >= 0 ? '高' : '低'} ${Math.abs(worst.cents).toFixed(0)} 音分。`;
    }
    if (!G.dimo)
        comment += ' 没贴笛膜,音色发闷。';
    out.innerHTML = `
    <table class="score">
      <tr><th>音</th><th>偏差(音分)</th><th>得分</th></tr>
      ${rows.map(r => `<tr class="${r.pts >= 100 ? 'good' : r.pts >= 60 ? 'ok' : 'bad'}">
        <td>${r.label}</td><td>${r.cents >= 0 ? '+' : ''}${r.cents.toFixed(1)}</td><td>${r.pts.toFixed(0)}</td></tr>`).join('')}
    </table>
    <div class="totals">
      <div>音准 <b>${acc.toFixed(0)}</b></div>
      <div>用料 <b>${mat}</b></div>
      <div>音色 <b>${timbre}</b></div>
      <div class="grand">总分 <b>${total}</b> —— ${rank}</div>
    </div>
    <p class="comment">${comment}</p>`;
    renderStatus();
}
// ---------------- 框架 ----------------
function showPage(name) {
    document.querySelectorAll('#tabs button').forEach(b => {
        b.classList.toggle('on', b.dataset.page === name);
    });
    document.querySelectorAll('.page').forEach(p => p.classList.remove('on'));
    $('page-' + name).classList.add('on');
}
function renderAll() {
    renderStatus();
    renderSelect();
    renderDrill();
    renderPlay();
    renderScore();
}
function initUI() {
    document.querySelectorAll('#tabs button').forEach(b => {
        b.addEventListener('click', () => showPage(b.dataset.page));
    });
    document.addEventListener('keydown', (evt) => {
        if (evt.code === 'Space' && document.getElementById('page-play').classList.contains('on')) {
            evt.preventDefault();
            startBlow();
        }
        const k = parseInt(evt.key);
        if (k >= 1 && k <= 6 && document.getElementById('page-play').classList.contains('on')) {
            G.fingering[k - 1] = !G.fingering[k - 1];
            G.preset = -1;
            renderPresets();
            renderHoleBtns();
            updateTuner();
        }
    });
    document.addEventListener('keyup', (evt) => {
        if (evt.code === 'Space')
            stopBlow();
    });
    say('师傅:「做笛子,开孔最难。孔开在哪、开多大,内壁匀不匀,吹孔膜孔怎么摆,差一点音就偏。开大了没法补,只能换竹子。」');
    renderAll();
}
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', initUI);
    else
        initUI();
}
