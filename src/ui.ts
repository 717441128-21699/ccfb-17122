// ================= 界面与游戏逻辑 =================

interface Stats {
  drills: number; enlarges: number; patches: number; saws: number; reams: number; bamboos: number;
}

const G = {
  flute: null as Flute | null,
  stats: { drills: 0, enlarges: 0, patches: 0, saws: 0, reams: 0, bamboos: 0 } as Stats,
  dimo: false,
  tool: 'probe' as string,   // probe | saw | drillBlow | drillMem | drillFinger | enlarge | patch
  drillFinger: 1,            // drillFinger 工具要钻的孔号
  bit: 5,                    // 钻头直径 mm
  fingering: [false, false, false, false, false, false] as boolean[],
  preset: -1,
  breath: 0.5,
  voice: null as Voice | null,
  measured: [] as number[],  // 已测内径的位置
  pendingSaw: -1,
  best: 0,
  log: [] as string[],
};

function $(id: string): HTMLElement { return document.getElementById(id)!; }

function say(msg: string): void {
  G.log.unshift(msg);
  if (G.log.length > 9) G.log.pop();
  const el = document.getElementById('logList');
  if (el) renderLogInto(el);
}

function renderLogInto(el: HTMLElement): void {
  el.innerHTML = G.log.map(m => `<div class="logline">· ${m}</div>`).join('');
}

// ---------------- SVG ----------------
const SVG_W = 920, SVG_H = 150, MARGIN = 26, TUBE_Y = 72, TUBE_H = 27;

function fluteScale(fl: Flute): number { return (SVG_W - 2 * MARGIN) / fl.length; }

const FINGER_LABEL = ['', '一', '二', '三', '四', '五', '六'];

function svgFlute(fl: Flute): string {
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
    if (h.kind === 'blow') { cls = 'hole blow'; label = '吹'; }
    else if (h.kind === 'mem') { cls = G.dimo ? 'hole mem dimo' : 'hole mem'; label = '膜'; }
    else { label = FINGER_LABEL[h.finger]; }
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
function svgProfile(fl: Flute): string {
  const W = SVG_W, H = 96, k = fluteScale(fl);
  const rmin = fl.def.r0 * 0.86, rmax = fl.def.r0 * 1.14;
  const yOf = (r: number) => 10 + (1 - (r - rmin) / (rmax - rmin)) * (H - 30);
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
function renderStatus(): void {
  const fl = G.flute;
  const mat = materialScore();
  $('status').innerHTML = fl
    ? `<b>${fl.def.name}</b> · ${fl.def.keyName} · 筒音目标 ${fl.def.solFreq.toFixed(1)}Hz · 用料分约 ${mat} · 最佳成绩 ${G.best || '—'}`
    : `还没选竹子 · 最佳成绩 ${G.best || '—'}`;
}

function materialScore(): number {
  const s = G.stats;
  return Math.max(0, Math.round(100 - 25 * (s.bamboos - 1) - 4 * s.patches - 3 * s.reams - 2 * s.saws - 1 * s.enlarges - 0.5 * s.drills));
}

// ---------------- 页 1:选竹 · 测量 ----------------
function renderSelect(): void {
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
    b.addEventListener('click', () => chooseBamboo((b as HTMLElement).dataset.bamboo!));
  });
}

function miniTube(def: BambooDef): string {
  const k = 300 / def.length;
  let s = `<svg viewBox="0 0 320 34" class="mini">`;
  s += `<rect x="8" y="8" width="${def.length * k}" height="18" rx="9" class="tube"/>`;
  for (let nx = 95; nx < def.length - 50; nx += 175) {
    s += `<line x1="${8 + nx * k}" y1="8" x2="${8 + nx * k}" y2="26" class="node"/>`;
  }
  s += `</svg>`;
  return s;
}

function chooseBamboo(id: string): void {
  const def = BAMBOOS.find(d => d.id === id);
  if (!def) return;
  if (G.flute && G.flute.holes.length > 0) {
    say(`「${G.flute.def.name}」做废了,换一根。`);
  }
  G.flute = { def, length: def.length, holes: [], bumps: def.bumps.map(b => ({ ...b })) };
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

function renderDrill(): void {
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

function renderTools(): void {
  const fl = G.flute!;
  const tools: { id: string; label: string; show: boolean }[] = [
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

  $('tools').innerHTML = tools.filter(t => t.show).map(t =>
    `<button data-tool="${t.id}" class="${G.tool === t.id || (t.id.startsWith('drillFinger') && G.tool === 'drillFinger' && G.drillFinger === +t.id.slice(11)) ? 'on' : ''}">${t.label}</button>`
  ).join('') + (G.pendingSaw > 0 ? `<button id="confirmSaw" class="danger">确认在 ${G.pendingSaw}mm 处锯断!</button>` : '');

  $('tools').querySelectorAll('button[data-tool]').forEach(b => {
    b.addEventListener('click', () => {
      const id = (b as HTMLElement).dataset.tool!;
      if (id.startsWith('drillFinger')) {
        G.tool = 'drillFinger';
        G.drillFinger = +id.slice(11);
      } else {
        G.tool = id;
      }
      renderTools();
    });
  });
  const cs = $('confirmSaw');
  if (cs) cs.addEventListener('click', doSaw);
}

function renderBits(): void {
  $('bits').innerHTML = BITS.map(d =>
    `<button data-bit="${d}" class="${G.bit === d ? 'on' : ''}">${d}</button>`).join('');
  $('bits').querySelectorAll('button').forEach(b => {
    b.addEventListener('click', () => { G.bit = +(b as HTMLElement).dataset.bit!; renderBits(); });
  });
}

function renderHoleList(): void {
  const fl = G.flute!;
  const el = $('holeList');
  if (!fl.holes.length) { el.innerHTML = '<p class="hint">一个孔都还没开。</p>'; return; }
  const sorted = fl.holes.slice().sort((a, b) => a.pos - b.pos);
  el.innerHTML = '<table class="holes"><tr><th>孔</th><th>位置</th><th>孔径</th><th>有效</th></tr>' +
    sorted.map(h => {
      const name = h.kind === 'blow' ? '吹孔' : h.kind === 'mem' ? '膜孔' : '指孔' + FINGER_LABEL[h.finger];
      return `<tr><td>${name}</td><td>${h.pos.toFixed(0)}mm</td><td>${h.dia.toFixed(1)}</td><td>${effDia(h).toFixed(1)}${h.patches ? '(胶' + h.patches + ')' : ''}</td></tr>`;
    }).join('') + '</table>';
}

function svgXToMm(evt: MouseEvent): number {
  const fl = G.flute!;
  const svg = $('fluteSvg') as any as SVGSVGElement;
  const r = svg.getBoundingClientRect();
  const xmm = ((evt.clientX - r.left) / r.width * SVG_W - MARGIN) / fluteScale(fl);
  return Math.round(xmm * 2) / 2;
}

function attachSvgHandlers(): void {
  const svg = $('fluteSvg') as any as SVGSVGElement;
  svg.addEventListener('click', (evt: MouseEvent) => {
    const fl = G.flute!;
    const x = svgXToMm(evt);
    if (x < 0 || x > fl.length) return;
    switch (G.tool) {
      case 'probe': doProbe(x); break;
      case 'ream': doReam(x); break;
      case 'saw': armSaw(x); break;
      case 'drillBlow': doDrill('blow', 0, x); break;
      case 'drillMem': doDrill('mem', 0, x); break;
      case 'drillFinger': doDrill('finger', G.drillFinger, x); break;
      case 'enlarge': doEnlarge(x); break;
      case 'patch': doPatch(x); break;
    }
  });
  svg.addEventListener('mousemove', (evt: MouseEvent) => {
    const fl = G.flute!;
    const x = svgXToMm(evt);
    const ghost = $('ghost');
    if (!ghost) return;
    if (x < 0 || x > fl.length || !G.tool.startsWith('drill')) { ghost.innerHTML = ''; return; }
    const k = fluteScale(fl);
    const rx = Math.max(3.5, (G.bit / 2) * k);
    ghost.innerHTML = `<ellipse cx="${MARGIN + x * k}" cy="${TUBE_Y}" rx="${rx}" ry="9" class="ghosthole"/>`;
  });
}

function doProbe(x: number): void {
  const fl = G.flute!;
  const rx = Math.round(x / 5) * 5;
  if (!G.measured.includes(rx)) G.measured.push(rx);
  const d = boreRadius(fl, rx) * 2;
  say(`探子到 ${rx}mm:内径 ∅${d.toFixed(1)}mm。`);
  renderDrill();
}

// 铰膛:把附近的内径鼓包铰掉一些;铰在匀处反而会铰出坑
function doReam(x: number): void {
  const fl = G.flute!;
  let best: BoreBump | null = null, bd = 70;
  for (const b of fl.bumps) {
    const d = Math.abs(b.center - x);
    if (d < bd && Math.abs(b.amp) > 0.004) { bd = d; best = b; }
  }
  if (best) {
    best.amp *= 0.5;
    G.stats.reams++;
    say(`在 ${best.center.toFixed(0)}mm 附近铰了一刀,内膛平了些(还剩 ${(Math.abs(best.amp) * 100).toFixed(1)}% 起伏)。`);
  } else {
    fl.bumps.push({ center: x, width: 35, amp: -0.012 });
    G.stats.reams++;
    say(`这儿内膛本来是匀的,铰出一个坑来。师傅直摇头。`);
  }
  renderAll();
}

function armSaw(x: number): void {
  const fl = G.flute!;
  const lowest = Math.max(0, ...fl.holes.map(h => h.pos));
  if (x < lowest + 20) { say('锯子不能落在孔上,往管尾挪。'); return; }
  if (x >= fl.length - 5) { say('这儿已经是管尾了。'); return; }
  if (x < 200) { say('锯这么短就成哨子了,再想想。'); return; }
  G.pendingSaw = Math.round(x);
  say(`在 ${G.pendingSaw}mm 处下锯?锯了可接不回去。`);
  renderDrill();
}

function doSaw(): void {
  const fl = G.flute!;
  if (G.pendingSaw <= 0) return;
  const removed = fl.length - G.pendingSaw;
  fl.length = G.pendingSaw;
  G.stats.saws++;
  G.pendingSaw = -1;
  say(`锯掉 ${removed}mm。筒音应该高了一些,去吹吹看。`);
  renderAll();
}

function drillCheck(fl: Flute, kind: HoleKind, finger: number, x: number): string | null {
  if (x < 20 || x > fl.length - 12) return '太靠边了,管子要裂。';
  for (const h of fl.holes) {
    if (Math.abs(h.pos - x) < 14) return '离别的孔太近,竹子吃不住。';
  }
  if (kind === 'mem') {
    const blow = findHole(fl, 'blow', 0);
    if (blow && x < blow.pos + 15) return '膜孔要在吹孔往管尾方向。';
  }
  if (kind === 'finger') {
    const blow = findHole(fl, 'blow', 0);
    if (blow && x < blow.pos + 20) return '指孔要在吹孔往管尾方向。';
    for (let j = 1; j <= 6; j++) {
      const hj = findHole(fl, 'finger', j);
      if (!hj) continue;
      if (j > finger && x > hj.pos - 12) return `指孔${FINGER_LABEL[finger]}要在指孔${FINGER_LABEL[j]}靠管尾一侧。`;
      if (j < finger && x < hj.pos + 12) return `指孔${FINGER_LABEL[finger]}要在指孔${FINGER_LABEL[j]}靠吹孔一侧。`;
    }
  }
  return null;
}

function doDrill(kind: HoleKind, finger: number, x: number): void {
  const fl = G.flute!;
  const err = drillCheck(fl, kind, finger, x);
  if (err) { say(err); return; }
  fl.holes.push({ kind, finger, pos: x, dia: G.bit, patches: 0 });
  G.stats.drills++;
  const name = kind === 'blow' ? '吹孔' : kind === 'mem' ? '膜孔' : '指孔' + FINGER_LABEL[finger];
  say(`${name}开在 ${x.toFixed(0)}mm,∅${G.bit}mm。钻小了能扩,钻大了只能贴胶。`);
  renderAll();
}

function holeNear(x: number): Hole | undefined {
  const fl = G.flute!;
  let best: Hole | undefined, bd = 12;
  for (const h of fl.holes) {
    const d = Math.abs(h.pos - x);
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}

function doEnlarge(x: number): void {
  const h = holeNear(x);
  if (!h) { say('点到孔上才能扩。'); return; }
  if (h.dia >= 12) { say('孔已经够大了,再扩就漏风了。'); return; }
  h.dia = Math.min(12, h.dia + 0.5);
  G.stats.enlarges++;
  say(`扩到 ∅${h.dia.toFixed(1)}mm,音会高一点。`);
  renderAll();
}

function doPatch(x: number): void {
  const h = holeNear(x);
  if (!h) { say('点到孔上才能贴胶。'); return; }
  if (h.patches >= 2) { say('胶贴太厚,音就闷死了。'); return; }
  h.patches++;
  G.stats.patches++;
  say(`贴了一层胶,有效孔径 ${effDia(h).toFixed(1)}mm,音会低一点。师傅皱了皱眉。`);
  renderAll();
}

// ---------------- 页 3:吹奏 · 调音 ----------------
function renderPlay(): void {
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

function renderPresets(): void {
  $('presets').innerHTML = NOTES.map((n, i) =>
    `<button data-preset="${i}" class="${G.preset === i ? 'on' : ''}">${n.fork ? '叉口' : ''}${n.name}</button>`).join('');
  $('presets').querySelectorAll('button').forEach(b => {
    b.addEventListener('click', () => {
      const i = +(b as HTMLElement).dataset.preset!;
      G.preset = i;
      G.fingering = NOTES[i].fingering.slice();
      renderPresets();
      renderHoleBtns();
      updateTuner();
    });
  });
}

function renderHoleBtns(): void {
  // 从上到下:孔六 → 孔一
  let html = '';
  for (let k = 6; k >= 1; k--) {
    const open = G.fingering[k - 1];
    html += `<button data-hole="${k}" class="fhole ${open ? 'open' : 'closed'}">${open ? '○' : '●'}<span>${FINGER_LABEL[k]}</span></button>`;
  }
  $('holeBtns').innerHTML = html;
  $('holeBtns').querySelectorAll('button').forEach(b => {
    b.addEventListener('click', () => {
      const k = +(b as HTMLElement).dataset.hole!;
      G.fingering[k - 1] = !G.fingering[k - 1];
      G.preset = -1;
      renderPresets();
      renderHoleBtns();
      updateTuner();
    });
  });
}

function currentTarget(): { freq: number; label: string } | null {
  const fl = G.flute;
  if (!fl || G.preset < 0) return null;
  const reg = G.breath >= 0.72 ? 2 : 1;
  const n = NOTES[G.preset];
  return {
    freq: targetFreq(fl.def, n, reg),
    label: (reg === 2 ? '高音' : '低音') + n.name,
  };
}

function attachPlayHandlers(): void {
  const breathEl = $('breath') as HTMLInputElement;
  breathEl.addEventListener('input', () => {
    G.breath = +breathEl.value / 100;
    updateTuner();
  });
  const blow = $('blowBtn');
  const start = (evt: Event) => { evt.preventDefault(); startBlow(); };
  const stop = () => stopBlow();
  blow.addEventListener('pointerdown', start);
  blow.addEventListener('pointerup', stop);
  blow.addEventListener('pointerleave', stop);
  $('refBtn').addEventListener('click', () => {
    const t = currentTarget();
    const fl = G.flute!;
    playReference(t ? t.freq : fl.def.solFreq, 0.9);
  });
  const dimoEl = $('dimo') as HTMLInputElement;
  if (!findHole(G.flute!, 'mem', 0)) {
    dimoEl.disabled = true;
    dimoEl.parentElement!.title = '还没钻膜孔';
  }
  dimoEl.addEventListener('change', () => {
    G.dimo = dimoEl.checked;
    say(G.dimo ? '贴上笛膜,声音一下子脆了。' : '揭了笛膜,声音发闷,像箫。');
    updateTuner();
  });
}

function startBlow(): void {
  const fl = G.flute;
  if (!fl) return;
  if (!findHole(fl, 'blow', 0)) { say('还没钻吹孔,吹不响。'); return; }
  if (G.voice) return;
  const p = computeFreq(fl, G.fingering, G.breath);
  G.voice = makeVoice(p.freq, G.breath, G.dimo);
}

function stopBlow(): void {
  if (G.voice) { G.voice.stop(); G.voice = null; }
}

function updateTuner(): void {
  const fl = G.flute;
  if (!fl || !document.getElementById('tNote')) return;
  $('breathVal').textContent = Math.round(G.breath * 100) + (G.breath >= 0.72 ? ' 超吹' : '');
  const p = computeFreq(fl, G.fingering, G.breath);
  if (G.voice && p.freq > 0) G.voice.update(p.freq, G.breath);
  const noteEl = $('tNote'), centsEl = $('tCents'), needle = $('tNeedle'), info = $('tInfo');
  if (p.freq <= 0) {
    noteEl.textContent = '--';
    centsEl.textContent = '';
    info.textContent = '先钻吹孔。';
    return;
  }
  const tgt = currentTarget();
  const nn = freqToNote(p.freq);
  let cents: number;
  if (tgt) {
    cents = 1200 * Math.log2(p.freq / tgt.freq);
    noteEl.textContent = tgt.label;
    centsEl.textContent = `${cents >= 0 ? '+' : ''}${cents.toFixed(1)} 音分`;
    centsEl.className = 'tcents ' + (Math.abs(cents) <= 6 ? 'good' : Math.abs(cents) <= 20 ? 'ok' : 'bad');
    info.textContent = `目标 ${tgt.freq.toFixed(1)}Hz · 实测 ${p.freq.toFixed(1)}Hz (${nn.name}) · 有效管长 ${p.Leff.toFixed(0)}mm`;
  } else {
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
function renderScore(): void {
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

function accept(): void {
  const fl = G.flute!;
  const out = $('scoreOut');
  const missing: string[] = [];
  if (!findHole(fl, 'blow', 0)) missing.push('吹孔');
  if (!findHole(fl, 'mem', 0)) missing.push('膜孔');
  for (let k = 1; k <= 6; k++) if (!findHole(fl, 'finger', k)) missing.push('指孔' + FINGER_LABEL[k]);
  if (missing.length) {
    out.innerHTML = `<p class="bad">师傅把管子掂了掂:「${missing.join('、')}都还没开,交的什么活?」</p>`;
    return;
  }
  interface Row { label: string; cents: number; pts: number; }
  const rows: Row[] = [];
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
  if (total > G.best) G.best = total;

  let worst = rows[0];
  for (const r of rows) if (r.pts < worst.pts) worst = r;

  let rank: string, comment: string;
  if (total >= 90) { rank = '出师'; comment = '师傅接过笛子吹了一段,没说话,把烟袋锅在鞋底磕了磕:「明天起,你坐里屋那张凳子。」'; }
  else if (total >= 78) { rank = '能卖钱'; comment = '「音准立住了,料也没糟蹋多少。拿到集上,有人要。」'; }
  else if (total >= 62) { rank = '及格'; comment = '「勉强能听。回去把音分表抄十遍,想想差在哪。」'; }
  else { rank = '回炉'; comment = '师傅听了一个音就放下了:「这音准,杀鸡呢?料钱从你工钱里扣。」'; }
  if (Math.abs(worst.cents) > 15) {
    comment += ` 最差的是${worst.label},偏了 ${worst.cents >= 0 ? '高' : '低'} ${Math.abs(worst.cents).toFixed(0)} 音分。`;
  }
  if (!G.dimo) comment += ' 没贴笛膜,音色发闷。';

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
function showPage(name: string): void {
  document.querySelectorAll('#tabs button').forEach(b => {
    b.classList.toggle('on', (b as HTMLElement).dataset.page === name);
  });
  document.querySelectorAll('.page').forEach(p => p.classList.remove('on'));
  $('page-' + name).classList.add('on');
}

function renderAll(): void {
  renderStatus();
  renderSelect();
  renderDrill();
  renderPlay();
  renderScore();
}

function initUI(): void {
  document.querySelectorAll('#tabs button').forEach(b => {
    b.addEventListener('click', () => showPage((b as HTMLElement).dataset.page!));
  });
  document.addEventListener('keydown', (evt) => {
    if (evt.code === 'Space' && document.getElementById('page-play')!.classList.contains('on')) {
      evt.preventDefault();
      startBlow();
    }
    const k = parseInt(evt.key);
    if (k >= 1 && k <= 6 && document.getElementById('page-play')!.classList.contains('on')) {
      G.fingering[k - 1] = !G.fingering[k - 1];
      G.preset = -1;
      renderPresets(); renderHoleBtns(); updateTuner();
    }
  });
  document.addEventListener('keyup', (evt) => {
    if (evt.code === 'Space') stopBlow();
  });
  say('师傅:「做笛子,开孔最难。孔开在哪、开多大,内壁匀不匀,吹孔膜孔怎么摆,差一点音就偏。开大了没法补,只能换竹子。」');
  renderAll();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI);
  else initUI();
}
