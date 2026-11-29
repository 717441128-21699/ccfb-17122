// ================= 竹料与调门 =================
// 五种竹子、三种调门,内径起伏各不相同(师傅编的料)

const BAMBOOS: BambooDef[] = [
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

// ================= 指法表 =================
// fingering[i] = 指孔 i+1 是否开着(1 最靠管尾,6 最靠吹孔)
// 筒音作 5:全按为 5(sol)

interface NoteDef {
  name: string;    // 简谱
  semis: number;   // 距筒音的半音数
  fingering: boolean[];
  fork: boolean;   // 是否叉口指法
}

const NOTES: NoteDef[] = [
  { name: '5',  semis: 0,  fingering: [false, false, false, false, false, false], fork: false },
  { name: '6',  semis: 2,  fingering: [true,  false, false, false, false, false], fork: false },
  { name: '7',  semis: 4,  fingering: [true,  true,  false, false, false, false], fork: false },
  { name: '1',  semis: 5,  fingering: [true,  true,  true,  false, false, false], fork: false },
  { name: '2',  semis: 7,  fingering: [true,  true,  true,  true,  false, false], fork: false },
  { name: '3',  semis: 9,  fingering: [true,  true,  true,  true,  true,  false], fork: false },
  { name: '4',  semis: 10, fingering: [true,  true,  true,  true,  false, true],  fork: true  },
  { name: '#4', semis: 11, fingering: [true,  true,  true,  true,  true,  true],  fork: false },
];

function targetFreq(def: BambooDef, note: NoteDef, register: number): number {
  return def.solFreq * Math.pow(2, note.semis / 12) * (register === 2 ? 2 : 1);
}

// 验收要考的音:低音 5 6 7 1 2 3、叉口 4,高音 5 6 7 1 2 3
interface RequiredNote { note: NoteDef; register: number; }
const REQUIRED: RequiredNote[] = [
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
