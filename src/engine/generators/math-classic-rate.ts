import type { Template } from '../item.ts';
import type { Rng } from '../rng.ts';
import { clock } from './math-rate-more.ts';
import { balancedTemplate, close, get, inUnit, lcm, n, NAMES, listed, need, twoNames, whole, type Problem } from './problem.ts';

const KM = 'กิโลเมตร', KMH = 'กิโลเมตรต่อชั่วโมง';
const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------- towards each other, or one behind the other

interface Duo {
  a: string; b: string; go: string; time: 'ชั่วโมง' | 'นาที' | 'วัน'; far: string; speed: readonly [number, number, number];
  toward: (d: string) => string; behind: (slow: string, fast: string, d: string) => string; pace: (v: string) => string; /** The first of the two is always the one ahead. */ inOrder?: true;
  /** The longest way two who meet can believably be apart, and the widest gap to make up. */ longest: number; lead: number; /** The longest they can believably keep going. */ most: number;
}
export const duos = (r: Rng): Duo[] => {
  const [A, B] = twoNames(r), kmh = (v: string): string => `ด้วยความเร็ว ${v} ${KMH}`, perMinute = (v: string): string => `นาทีละ ${v} เมตร`, hourly = (v: string): string => `ชั่วโมงละ ${v} ${KM}`;
  return [
    { a: 'รถเก๋ง', b: 'รถตู้', go: 'วิ่ง', time: 'ชั่วโมง', far: KM, speed: [12, 22, 5], toward: (d) => `สองเมืองห่างกัน ${d} ${KM} รถเก๋งกับรถตู้ออกจากคนละเมืองพร้อมกัน วิ่งเข้าหากัน`, behind: (s, f, d) => `${s}ออกเดินทางไปก่อน ตอนนี้อยู่ข้างหน้า${f} ${d} ${KM}บนทางหลวงเส้นเดียวกัน`, pace: kmh, longest: 900, lead: 100, most: 5 },
    { a: A, b: B, go: 'เดิน', time: 'นาที', far: 'เมตร', speed: [8, 18, 5], toward: (d) => `${A}กับ${B}ยืนอยู่คนละปลายของทางเดินริมคลองที่ยาว ${d} เมตร แล้วเดินเข้าหากันพร้อมกัน`, behind: (s, f, d) => `${f}เดินตามหลัง${s}อยู่ ${d} เมตรบนทางเดินริมคลอง`, pace: perMinute, longest: 2000, lead: 300, most: 20 },
    { a: A, b: B, go: 'วิ่ง', time: 'นาที', far: 'เมตร', speed: [12, 24, 10], toward: (d) => `${A}กับ${B}ยืนอยู่คนละปลายของถนนริมเขื่อนที่ยาว ${d} เมตร แล้ววิ่งเข้าหากันพร้อมกัน`, behind: (s, f, d) => `ในงานวิ่งการกุศล ${s}วิ่งนำหน้า${f}อยู่ ${d} เมตร`, pace: perMinute, longest: 4000, lead: 600, most: 15 },
    { a: 'ขบวนแรก', b: 'ขบวนที่สอง', inOrder: true, go: 'วิ่ง', time: 'ชั่วโมง', far: KM, speed: [10, 24, 5], toward: (d) => `สถานีสองแห่งห่างกัน ${d} ${KM} รถไฟสองขบวนออกจากคนละสถานีพร้อมกันบนรางคู่ และวิ่งเข้าหากัน`, behind: (s, f, d) => `รถไฟ${s}ออกจากสถานีไปก่อน ตอนนี้อยู่ข้างหน้า${f} ${d} ${KM} และวิ่งไปทางเดียวกันบนรางคู่ขนาน`, pace: kmh, longest: 900, lead: 120, most: 6 },
    { a: 'เรือหางยาว', b: 'เรือโดยสาร', go: 'แล่น', time: 'ชั่วโมง', far: KM, speed: [5, 18, 2], toward: (d) => `ท่าเรือสองแห่งห่างกัน ${d} ${KM} เรือหางยาวกับเรือโดยสารออกจากคนละท่าพร้อมกัน แล่นเข้าหากัน`, behind: (s, f, d) => `${s}ออกจากท่าไปก่อน ตอนนี้อยู่ข้างหน้า${f} ${d} ${KM}ในแม่น้ำสายเดียวกัน`, pace: hourly, longest: 250, lead: 40, most: 5 },
    { a: 'ทีมแรก', b: 'ทีมที่สอง', go: 'ทาสี', time: 'วัน', far: 'เมตร', speed: [4, 20, 5], toward: (d) => `ช่างสองทีมทาสีขอบถนนยาว ${d} เมตร เริ่มพร้อมกันจากคนละปลายและทาเข้าหากัน`, behind: (s, f, d) => `ช่างสองทีมทาสีขอบถนนคนละฝั่งไปทางเดียวกัน ตอนนี้${f}ตามหลัง${s}อยู่ ${d} เมตร`, pace: (v) => `ได้วันละ ${v} เมตร`, longest: 1500, lead: 300, most: 12 },
    { a: 'หุ่นยนต์สีขาว', b: 'หุ่นยนต์สีดำ', go: 'วิ่ง', time: 'นาที', far: 'เมตร', speed: [10, 40, 1], toward: (d) => `หุ่นยนต์ส่งของสองตัวอยู่คนละปลายของโกดังยาว ${d} เมตร แล้ววิ่งเข้าหากันพร้อมกัน`, behind: (s, f, d) => `หุ่นยนต์ส่งของสองตัววิ่งทางเดียวกันในโกดัง ${f}ตามหลัง${s}อยู่ ${d} เมตร`, pace: perMinute, longest: 400, lead: 100, most: 10 },
    { a: A, b: B, go: 'ขี่จักรยาน', time: 'ชั่วโมง', far: KM, speed: [10, 26, 1], toward: (d) => `บ้านของ${A}กับ${B}ห่างกัน ${d} ${KM} ทั้งสองออกจากบ้านพร้อมกันและขี่จักรยานเข้าหากัน`, behind: (s, f, d) => `${s}ขี่จักรยานออกไปก่อน ตอนนี้อยู่ข้างหน้า${f} ${d} ${KM}บนถนนเส้นเดียวกัน`, pace: hourly, longest: 120, lead: 20, most: 4 },
  ];
};
const meeting = balancedTemplate('math.meeting-2', 'math-rate', [2, 3], () => ['time', 'time', 'clock', 'place'] as const, (r, level, kind): Problem => {
  const p = r.pick(duos(r)), speed = (): number => r.int(p.speed[0], p.speed[1]) * p.speed[2], drawn = [speed(), speed()], chase = level === 3, [u = 0, v = 0] = chase && p.inOrder ? [...drawn].sort((x, y) => x - y) : drawn, t = r.int(2, p.most), gap = Math.abs(u - v), both = u + v;
  const change = chase ? gap : both, D = change * t, [slow, fast] = [Math.min(u, v), Math.max(u, v)], lead = u < v ? p.a : p.b, tail = u < v ? p.b : p.a, show = inUnit(p.time);
  need(u !== v && gap >= 2 && D <= (chase ? p.lead : p.longest) && fast <= 2 * slow && (kind !== 'clock' || p.time !== 'วัน') && (chase || p.time === 'ชั่วโมง' || Number.isInteger(D / gap)));
  const told = chase ? `${p.behind(lead, tail, n(D))} ${lead}${p.go}${p.pace(n(slow))} ${tail}${p.go}${p.pace(n(fast))}` : `${p.toward(n(D))} ${p.a}${p.go}${p.pace(n(u))} ${p.b}${p.go}${p.pace(n(v))}`;
  const when = chase ? `${tail}จะตามทัน` : p.time === 'วัน' ? 'จะมาบรรจบกัน' : 'จะพบกัน', step = chase ? `ไปทางเดียวกัน ทุก 1 ${p.time} ใกล้กันขึ้น ${n(fast)} − ${n(slow)} = ${n(gap)} ${p.far}` : `เข้าหากัน ทุก 1 ${p.time} ใกล้กันขึ้น ${n(u)} + ${n(v)} = ${n(both)} ${p.far}`;
  const trap = chase ? `ไปทางเดียวกันให้ลบความเร็ว ได้ ${n(gap)} ถ้าบวกจะได้ ${n(both)} ซึ่งใช้ตอนเข้าหากัน` : `เข้าหากันให้บวกความเร็ว ได้ ${n(both)} ถ้าลบจะได้ ${n(gap)} ซึ่งใช้ตอนไปทางเดียวกัน`, found = `ใช้เวลา ${n(D)} ÷ ${n(change)} = ${n(t)} ${p.time}`;
  const check = chase ? fast * t === slow * t + D : u * t + v * t === D;
  const times: readonly (readonly [number, () => string])[] = [
    [D / (chase ? both : gap), () => (chase ? `เอาความเร็วมาบวกกันเป็น ${n(both)} แต่ไปทางเดียวกันต้องลบ` : `เอาความเร็วมาลบกันเป็น ${n(gap)} แต่เข้าหากันต้องบวก`)],
    [D / u, () => `หารด้วย ${n(u)} ของ${p.a}อย่างเดียว แต่${p.b}ก็เคลื่อนที่อยู่ด้วย`], [D / v, () => `หารด้วย ${n(v)} ของ${p.b}อย่างเดียว แต่${p.a}ก็เคลื่อนที่อยู่ด้วย`],
    [t + 1, () => `${n(change)} × ${n(t + 1)} = ${n(change * (t + 1))} เกินระยะห่าง ${n(D)} ${p.far}ไปแล้ว`], [t - 1, () => `${n(change)} × ${n(t - 1)} = ${n(change * (t - 1))} ยังไม่ครบระยะห่าง ${n(D)} ${p.far}`],
    [2 * t, () => `หารด้วย ${n(change / 2)} ซึ่งเป็นครึ่งหนึ่งของ ${n(change)} ไม่ต้องแบ่งครึ่ง`], [t / 2, () => `ได้ ${n(t)} แล้วหารสองอีกครั้ง ทั้งที่คิดครบสองฝ่ายแล้ว`], [chase ? t + D / both : D / (2 * fast), () => (chase ? `หาเวลาทั้งแบบลบและแบบบวกแล้วเอามารวมกัน ใช้แบบลบอย่างเดียวพอ` : `คิดเหมือนทั้งสองฝ่ายเร็ว ${n(fast)} เท่ากัน`)],
    [t - 2, () => `${n(change)} × ${n(t - 2)} = ${n(change * (t - 2))} ยังไม่ครบระยะห่าง ${n(D)} ${p.far}`], [t + 2, () => `${n(change)} × ${n(t + 2)} = ${n(change * (t + 2))} เกินระยะห่าง ${n(D)} ${p.far}ไปแล้ว`],
  ];
  if (kind === 'time') return { pattern: 'math.meeting', value: t, show, check, trap, stem: `${told} ${when}ในกี่${p.time}`, slips: whole(...times), steps: [step, found, chase ? `ตรวจ: ${tail}ไปได้ ${n(fast * t)} ${lead}ไปได้ ${n(slow * t)} ต่างกัน ${n(D)} ${p.far}` : `ตรวจ: ${n(u)} × ${n(t)} + ${n(v)} × ${n(t)} = ${n(u * t)} + ${n(v * t)} = ${n(D)} ${p.far}`] };
  if (kind === 'clock') {
    const per = p.time === 'ชั่วโมง' ? 60 : 1, from = r.int(5, p.time === 'ชั่วโมง' ? 12 : 17) * 60 + r.pick([0, 10, 15, 20, 30, 45]), value = from + t * per;
    return {
      pattern: 'math.meeting', value, show: clock, check, trap, apart: per === 60 ? 30 : 1, stem: `${told} ${chase ? 'ตอนนี้' : 'ถ้าเริ่ม'}เวลา ${clock(from)} ${when}เวลาใด`,
      slips: whole(...times, [from, () => '']).filter((s) => s.why !== '').map((s) => ({ value: from + s.value * per, why: `${s.why} จึงได้เวลา ${clock(from + s.value * per)}` })), steps: [step, found, `${clock(from)} บวก ${n(t)} ${p.time} เป็น ${clock(value)}`],
    };
  }
  const i = r.int(0, 1), who = chase ? tail : i === 0 ? p.a : p.b, x = chase ? fast : i === 0 ? u : v, other = chase ? lead : i === 0 ? p.b : p.a, y = both - x;
  return {
    pattern: 'math.meeting', value: x * t, show: inUnit(p.far), check, trap, stem: `${told} ${chase ? `${who}ต้อง${p.go}ไปอีกกี่${p.far}จึงจะตามทัน` : `ตอนที่${p.time === 'วัน' ? 'ทามาบรรจบกัน' : 'พบกัน'} ${who}${p.go}ไปได้กี่${p.far}`}`,
    slips: whole(
      [y * t, () => `นี่คือระยะของ${other} คือ ${n(y)} × ${n(t)} โจทย์ถาม${who}`], [chase ? NaN : D / 2, () => `คิดว่าเจอกันตรงกลางพอดี แต่สองฝ่ายเร็วไม่เท่ากัน`], [chase ? D : NaN, () => `${n(D)} คือระยะห่างตอนแรก แต่ระหว่างที่ไล่ตาม ${other}ยังไปต่อ`],
      [x * (t + 1), () => `นับเวลาเกินเป็น ${n(t + 1)} ${p.time}`], [x * (t - 1), () => `นับเวลาแค่ ${n(t - 1)} ${p.time}`], [chase ? x * t + D : NaN, () => `บวกระยะห่าง ${n(D)} เข้าไปอีก ทั้งที่รวมอยู่ใน ${n(x * t)} แล้ว`], [chase ? NaN : D, () => `${n(D)} คือทางทั้งหมด ซึ่งเป็นของสองฝ่ายรวมกัน`],
      [(x * D) / (chase ? both : gap), () => (chase ? `หาเวลาโดยบวกความเร็วเป็น ${n(both)} แต่ไปทางเดียวกันต้องลบ` : `หาเวลาโดยลบความเร็วเหลือ ${n(gap)} แต่เข้าหากันต้องบวก`)], [x, () => `นี่คือระยะใน 1 ${p.time} แต่ใช้ ${n(t)} ${p.time}`],
    ),
    steps: [step, found, `${who}ไปได้ ${n(x)} × ${n(t)} = ${n(x * t)} ${p.far}`],
  };
}, ['meeting']);

// ---------------------------------------------------------------- there and back

export interface Ride { go: (from: string) => string; out: string; home: string; /** The same way home, and the verb for it, when its speed is asked. */ same: string; ret: string; /** How many times as fast as the other way one way can be. */ steep?: number; speed: readonly [number, number, number]; /** Speeds on the way home, where they differ. */ back?: readonly [number, number, number]; /** Distances one way: the shortest and the longest. */ road: readonly [number, number]; /** The longest believable time for one way. */ hours: number; /** The way that must be the faster one. */ faster?: 'out' | 'home' }
export const rides = (A: string): Ride[] => [
  { go: (d) => `${A}ขับรถไปบ้านญาติ${d}`, out: 'ขาไปขับ', home: 'ขากลับใช้ทางเดิม ขับ', same: 'ขากลับใช้ทางเดิม', ret: 'ขากลับขับ', speed: [12, 22, 5], road: [30, 540], hours: 6 },
  { go: (d) => `${A}ขี่จักรยานไปน้ำตก${d}`, out: 'ขาไปขี่', home: 'ขากลับใช้ทางเดิม ขี่', same: 'ขากลับใช้ทางเดิม', ret: 'ขากลับขี่', speed: [8, 28, 1], road: [6, 60], hours: 5 },
  { go: (d) => `${A}ขี่มอเตอร์ไซค์ไปตลาดต่างอำเภอ${d}`, out: 'ขาไปขี่', home: 'ขากลับใช้ทางเดิม ขี่', same: 'ขากลับใช้ทางเดิม', ret: 'ขากลับขี่', speed: [12, 35, 2], road: [10, 90], hours: 3 },
  { go: (d) => `รถโดยสารวิ่งจากสถานีต้นทางไปปลายทาง${d}`, out: 'เที่ยวไปวิ่ง', home: 'เที่ยวกลับใช้ทางเดิม วิ่ง', same: 'เที่ยวกลับใช้ทางเดิม', ret: 'เที่ยวกลับวิ่ง', speed: [9, 20, 5], road: [30, 480], hours: 6 },
  { go: (d) => `ลุงข้างบ้านขับรถอีแต๋นขนข้าวไปยุ้ง${d}`, out: 'ขาไปบรรทุกหนัก ขับ', home: 'ขากลับรถเปล่า ขับทางเดิม', same: 'ขากลับรถเปล่าใช้ทางเดิม', ret: 'ขากลับขับ', speed: [8, 18, 1], back: [12, 30, 1], road: [3, 45], hours: 3, faster: 'home' },
  { go: (d) => `โดรนบินไปส่งยาที่หมู่บ้านบนเขา${d}`, out: 'ขาไปบินทวนลม', home: 'ขากลับบินตามลมในเส้นทางเดิม', same: 'ขากลับบินตามลมในเส้นทางเดิม', ret: 'ขากลับบิน', steep: 1.5, speed: [20, 48, 1], back: [30, 72, 1], road: [5, 60], hours: 2, faster: 'home' },
  { go: (d) => `เรือโดยสารแล่นไปเกาะ${d}`, out: 'ขาไปแล่น', home: 'ขากลับใช้เส้นทางเดิม แล่น', same: 'ขากลับใช้เส้นทางเดิม', ret: 'ขากลับแล่น', speed: [10, 50, 1], road: [6, 120], hours: 5 },
  { go: (d) => `${A}วิ่งออกกำลังไปสวนสาธารณะ${d}`, out: 'ขาไปวิ่ง', home: 'ขากลับเดินกลับทางเดิม', same: 'ขากลับเดินกลับทางเดิม', ret: 'ขากลับเดิน', speed: [8, 12, 1], back: [4, 6, 1], road: [2, 12], hours: 2, faster: 'out' },
  { go: (d) => `${A}เดินขึ้นเขาไปจุดชมวิว${d}`, out: 'ขาขึ้นเดิน', home: 'ขาลงเดินกลับทางเดิม', same: 'ขาลงเดินกลับทางเดิม', ret: 'ขาลงเดิน', speed: [2, 4, 1], back: [3, 6, 1], road: [1, 12], hours: 5, faster: 'home' },
  { go: (d) => `รถบรรทุกขนข้าวไปโรงสี${d}`, out: 'ขาไปมีของเต็มคัน วิ่ง', home: 'ขากลับรถเปล่า วิ่งทางเดิม', same: 'ขากลับรถเปล่าใช้ทางเดิม', ret: 'ขากลับวิ่ง', speed: [8, 13, 5], back: [10, 18, 5], road: [20, 360], hours: 6, faster: 'home' },
  { go: (d) => `รถไฟวิ่งจากกรุงเทพฯ ไปต่างจังหวัด${d}`, out: 'เที่ยวไปวิ่ง', home: 'เที่ยวกลับใช้รางเดิม วิ่ง', same: 'เที่ยวกลับใช้รางเดิม', ret: 'เที่ยวกลับวิ่ง', speed: [10, 24, 5], road: [60, 720], hours: 9 },
  { go: (d) => `เครื่องบินบินจากกรุงเทพฯ ไปต่างประเทศ${d}`, out: 'ขาไปบินทวนลม', home: 'ขากลับบินตามลมในเส้นทางเดิม', same: 'ขากลับบินตามลมในเส้นทางเดิม', ret: 'ขากลับบิน', steep: 1.3, speed: [54, 78, 10], back: [60, 92, 10], road: [300, 5400], hours: 8, faster: 'home' },
];
const averageSpeed = balancedTemplate('math.average-speed-2', 'math-rate', [3, 4], (level) => (level === 3 ? (['told', 'told', 'told', 'told', 'told', 'untold'] as const) : (['untold', 'back', 'back', 'told'] as const)), (r, level, kind): Problem => {
  const t = r.pick(rides(r.pick(NAMES))), speed = ([from, to, step]: readonly [number, number, number]): number => r.int(from, to) * step, a = speed(t.speed), b = speed(t.back ?? t.speed), told = kind === 'told' || (kind === 'back' && r.chance(0.5)), d = told ? (r.int(1, 16) * lcm(a, b)) / 2 : lcm(a, b), x = d / a, y = d / b, M = (2 * d) / (x + y), show = inUnit(KMH), [low, high] = [Math.min(a, b), Math.max(a, b)];
  need(a !== b && high <= (t.steep ?? 2.5) * low && Number.isInteger(M) && Number.isInteger(d) && (!told || (d >= t.road[0] && d <= t.road[1] && Math.max(x, y) <= t.hours)) && x + y <= (level === 3 ? 20 : 30) && (t.faster === undefined || (t.faster === 'out') === a > b));
  const open = `${t.go(told ? ` ซึ่งห่างออกไป ${n(d)} ${KM}` : '')} ${t.out}ด้วยความเร็ว ${n(a)} ${KMH}`, check = close(1 / a + 1 / b, 2 / M);
  const assume = told ? [] : [`สมมติทางเที่ยวละ ${n(d)} ${KM} เลือกเลขที่หารลงตัว คำตอบไม่เปลี่ยน`], trap = 'ความเร็วเฉลี่ยคือระยะทางทั้งหมดหารด้วยเวลาทั้งหมด ไม่ใช่เอาความเร็วมาบวกกันแล้วหารสอง';
  if (kind !== 'back') return {
    pattern: 'math.average-speed', value: M, show, check, trap, stem: `${open} ${t.home}ด้วยความเร็ว ${n(b)} ${KMH} ถ้าไม่นับเวลาพัก ความเร็วเฉลี่ยทั้งไปและกลับเท่ากับกี่${KMH}`,
    slips: whole(
      [(a + b) / 2, () => `เอา ${n(a)} กับ ${n(b)} มาบวกแล้วหารสอง แต่ขาที่ช้ากว่าใช้เวลานานกว่า`], [M / 2, () => `ใช้ระยะทางขาเดียว ${n(d)} ${KM} แต่ไปกลับต้องเป็น ${n(2 * d)}`], [low, () => `${n(low)} คือความเร็วของขาที่ช้ากว่าเท่านั้น`], [high, () => `${n(high)} คือความเร็วของขาที่เร็วกว่าเท่านั้น`],
      [a + b, () => `เอา ${n(a)} บวก ${n(b)} ความเร็วเฉลี่ยต้องอยู่ระหว่างสองค่านี้`], [high - low, () => `เอา ${n(high)} ลบ ${n(low)} ได้แค่ส่วนต่างของความเร็ว`],
      [(2 * d) / (x + y + 1), () => `คิดเวลารวมเป็น ${n(x + y + 1)} ชั่วโมง แต่ ${n(x)} + ${n(y)} = ${n(x + y)}`], [(2 * d) / (x + y - 1), () => `คิดเวลารวมเป็น ${n(x + y - 1)} ชั่วโมง แต่ ${n(x)} + ${n(y)} = ${n(x + y)}`], [(M + low) / 2, () => `${n((M + low) / 2)} × ${n(x + y)} ชั่วโมง ได้ระยะทางไม่ถึง ${n(2 * d)} ${KM}`],
    ),
    steps: [...assume, `ไปใช้ ${n(d)} ÷ ${n(a)} = ${n(x)} ชั่วโมง กลับใช้ ${n(d)} ÷ ${n(b)} = ${n(y)} ชั่วโมง`, `ระยะทางรวม ${n(2 * d)} ${KM} เวลารวม ${n(x + y)} ชั่วโมง`, `เฉลี่ย ${n(2 * d)} ÷ ${n(x + y)} = ${n(M)} ${KMH}`],
  };
  return {
    pattern: 'math.average-speed', value: b, show, check, trap: `จะเอา ${n(M)} คูณสองแล้วลบ ${n(a)} ไม่ได้ เพราะสองขาใช้เวลาไม่เท่ากัน`, stem: `${open} ${t.same} ถ้าไม่นับเวลาพัก ความเร็วเฉลี่ยทั้งไปและกลับเท่ากับ ${n(M)} ${KMH} ${t.ret}ด้วยความเร็วกี่${KMH}`,
    slips: whole(
      [2 * M - a, () => `คิดว่า ${n(M)} คือ (${n(a)} + ขากลับ) ÷ 2 แต่สองขาใช้เวลาไม่เท่ากัน`], [M, () => `${n(M)} คือความเร็วเฉลี่ยทั้งไปและกลับ ไม่ใช่ของขากลับ`], [d / (x + y), () => `เอาเวลาทั้งหมด ${n(x + y)} ชั่วโมงไปหารทางขาเดียว ต้องหักเวลาขาไปก่อน`], [a, () => `${n(a)} คือความเร็วขาไป ถ้ากลับเร็วเท่ากัน ค่าเฉลี่ยต้องเป็น ${n(a)}`],
      [Math.abs(M - a), () => `เอา ${n(Math.max(M, a))} ลบ ${n(Math.min(M, a))} ได้แค่ส่วนต่างของความเร็ว`], [M + a, () => `เอา ${n(M)} บวก ${n(a)} แต่ต้องหาเวลาของขากลับก่อน`], [d / (y + 1), () => `คิดเวลาขากลับเป็น ${n(y + 1)} ชั่วโมง แต่ ${n(x + y)} − ${n(x)} = ${n(y)}`], [d / (y - 1), () => `คิดเวลาขากลับเป็น ${n(y - 1)} ชั่วโมง แต่ ${n(x + y)} − ${n(x)} = ${n(y)}`], [(2 * d) / y, () => `เอาระยะทางไปกลับ ${n(2 * d)} มาหารเวลาขากลับ ต้องใช้แค่ขาเดียว ${n(d)}`],
    ),
    steps: [...assume, `เวลาทั้งหมด ${n(2 * d)} ÷ ${n(M)} = ${n(x + y)} ชั่วโมง`, `ขาไปใช้ ${n(d)} ÷ ${n(a)} = ${n(x)} ชั่วโมง ขากลับจึงเหลือ ${n(x + y)} − ${n(x)} = ${n(y)} ชั่วโมง`, `ขากลับ ${n(d)} ÷ ${n(y)} = ${n(b)} ${KMH}`],
  };
}, ['average-speed']);

// ---------------------------------------------------------------- shared work

interface Job { who: readonly [string, string, string]; open: string; alone: string; unit: 'วัน' | 'ชั่วโมง' | 'นาที'; /** The longest and the shortest believable time for one alone. */ longest: number; least: number; help: string; /** The same with the number of helpers: "ทั้งสองคนช่วยกันพิมพ์". */ all: (k: string) => string; /** Several jobs like this one. */ lots: (v: string) => string; done: string }
export const jobs = (r: Rng): Job[] => {
  const [a = '', b = '', c = ''] = r.shuffle(NAMES), people = [a, b, c] as const;
  return [
    { who: people, open: 'งานพิมพ์เอกสารชุดหนึ่ง', alone: 'ทำคนเดียวเสร็จใน', unit: 'วัน', longest: 30, least: 3, help: 'ช่วยกันพิมพ์', all: (k) => `ทั้ง${k}คนช่วยกันพิมพ์`, lots: (v) => `มีเอกสารแบบนี้ ${v} ชุด`, done: 'พิมพ์เสร็จ' },
    { who: people, open: 'ทาสีห้องประชุมห้องหนึ่ง', alone: 'ทาคนเดียวเสร็จใน', unit: 'ชั่วโมง', longest: 24, least: 4, help: 'ช่วยกันทา', all: (k) => `ทั้ง${k}คนช่วยกันทา`, lots: (v) => `มีห้องขนาดเท่านี้ ${v} ห้อง`, done: 'ทาเสร็จ' },
    { who: ['รถเกี่ยวคันสีแดง', 'รถเกี่ยวคันสีเขียว', 'รถเกี่ยวคันสีเหลือง'], open: 'เกี่ยวข้าวแปลงใหญ่แปลงหนึ่ง', alone: 'เกี่ยวคันเดียวเสร็จใน', unit: 'ชั่วโมง', longest: 30, least: 4, help: 'ช่วยกันเกี่ยว', all: (k) => `ใช้ทั้ง${k}คันช่วยกันเกี่ยว`, lots: (v) => `มีนาขนาดเท่านี้ ${v} แปลง`, done: 'เกี่ยวเสร็จ' },
    { who: ['เครื่องพิมพ์รุ่นเก่า', 'เครื่องพิมพ์รุ่นใหม่', 'เครื่องพิมพ์สำรอง'], open: 'พิมพ์ข้อสอบกองหนึ่ง', alone: 'พิมพ์เครื่องเดียวเสร็จใน', unit: 'นาที', longest: 120, least: 10, help: 'เปิดพร้อมกัน', all: (k) => `เปิดทั้ง${k}เครื่องพร้อมกัน`, lots: (v) => `มีข้อสอบแบบนี้ ${v} กอง`, done: 'พิมพ์เสร็จ' },
    { who: ['กลุ่มแม่บ้าน', 'กลุ่มเยาวชน', 'กลุ่มผู้สูงอายุ'], open: 'เย็บหน้ากากผ้าหนึ่งล็อต', alone: 'ทำกลุ่มเดียวเสร็จใน', unit: 'วัน', longest: 30, least: 3, help: 'ช่วยกันเย็บ', all: (k) => `ทั้ง${k}กลุ่มช่วยกันเย็บ`, lots: (v) => `มีงานแบบนี้ ${v} ล็อต`, done: 'เย็บเสร็จ' },
    { who: people, open: 'ทำความสะอาดหอประชุม', alone: 'ทำคนเดียวเสร็จใน', unit: 'นาที', longest: 180, least: 45, help: 'ช่วยกันทำ', all: (k) => `ทั้ง${k}คนช่วยกันทำ`, lots: (v) => `มีหอประชุมขนาดเท่านี้ ${v} แห่ง`, done: 'ทำเสร็จ' },
    { who: ['ทีมเหนือ', 'ทีมใต้', 'ทีมกลาง'], open: 'ขุดคลองส่งน้ำช่วงหนึ่ง', alone: 'ขุดทีมเดียวเสร็จใน', unit: 'วัน', longest: 60, least: 6, help: 'ช่วยกันขุด', all: (k) => `ทั้ง${k}ทีมช่วยกันขุด`, lots: (v) => `มีคลองยาวเท่านี้ ${v} ช่วง`, done: 'ขุดเสร็จ' },
    { who: people, open: 'ทาสีรั้วโรงเรียน', alone: 'ทาคนเดียวเสร็จใน', unit: 'ชั่วโมง', longest: 36, least: 5, help: 'ช่วยกันทา', all: (k) => `ทั้ง${k}คนช่วยกันทา`, lots: (v) => `มีรั้วยาวเท่านี้ ${v} แนว`, done: 'ทาเสร็จ' },
  ];
};
/** Times of two workers who finish together in a whole number of days, hours or slots of five minutes. */
const MATES = Array.from({ length: 59 }, (_, i) => i + 2).flatMap((a) => Array.from({ length: 59 }, (_, i) => [a, i + 2] as const)).filter(([a, b]) => a !== b && Number.isInteger((a * b) / (a + b)) && lcm(a, b) <= 360 && Math.max(a, b) <= 4 * Math.min(a, b));
const workTogether = balancedTemplate('math.work-together-2', 'math-rate', [2, 3, 4], (level) => (level === 2 ? (['both', 'lots', 'lots', 'half'] as const) : level === 3 ? (['both', 'lots', 'sooner', 'sooner', 'other'] as const) : (['three', 'three', 'lots-three', 'other'] as const)), (r, level, kind): Problem => {
  const j = r.pick(jobs(r)), slots = j.unit === 'นาที' ? 5 : 1, most = Math.floor(j.longest / slots), least = Math.ceil(j.least / slots), some = (): number => r.int(least, most), triple = kind.endsWith('three'), free = triple || kind.startsWith('lots') || kind === 'half', lots = kind.startsWith('lots') ? r.int(2, 6) : 1;
  const [a, b] = (free ? [some(), some()] : r.pick(MATES.filter((m) => Math.max(...m) <= most && Math.min(...m) >= least))).map((x) => x * slots) as [number, number], c = triple ? some() * slots : 0, list = c === 0 ? [a, b] : [a, b, c], L = list.reduce(lcm), rates = list.map((x) => L / x), all = sum(rates), t = L / all, [X, Y, Z] = j.who, show = inUnit(j.unit);
  const low = Math.min(...list), high = Math.max(...list);
  need(new Set(list).size === list.length && L <= 360 && high <= 4 * low && (level !== 2 || L <= 180));
  const check = close(sum(list.map((x) => t / x)), 1), say = (w: string, x: number): string => `${w}${j.alone} ${n(x)} ${j.unit}`, pieces = `แบ่งงานเป็น ${n(L)} ชิ้น เพราะหารด้วย ${listed(list)} ลงตัว`, each = `1 ${j.unit} ทำได้ ${rates.map(n).join(' + ')} = ${n(all)} ชิ้น`;
  /** Several jobs of the same size, or half a job: the same daily pieces, another amount of work. */
  function extra(): Problem {
    const half = kind === 'half', work = half ? L / 2 : L * lots, value = work / all, k = list.length, size = `${n(lots)} เท่า`; need(Number.isInteger(value) && value >= 2 && (j.unit === 'นาที' || value <= 60) && Number.isInteger(work));
    const slow = sum(list) / k, scale = half ? 0.5 : lots;
    return {
      pattern: 'math.work-together', value, show, check: close(sum(list.map((x) => value / x)), scale), stem: `${j.open} ${say(X, a)} ${say(Y, b)}${c === 0 ? '' : ` ${say(Z, c)}`} ${half ? `ตอนนี้งานเสร็จไปแล้วครึ่งหนึ่ง ถ้าจากนี้${j.all(k === 2 ? 'สอง' : 'สาม')}` : `ถ้า${j.lots(n(lots))} แล้ว${j.all(k === 2 ? 'สอง' : 'สาม')}`} จะ${half ? 'เสร็จทั้งหมดในอีก' : 'เสร็จใน'}กี่${j.unit}`,
      slips: whole(
        [slow * scale, () => `เอาเวลาของแต่ละฝ่ายมาเฉลี่ยได้ ${n(slow)} แล้วคูณ ${half ? '1/2' : n(lots)} แต่ช่วยกันต้องเร็วกว่านั้น`], [t, () => `นี่คือเวลาของงานเต็ม 1 งาน ${half ? 'แต่ข้อนี้เหลืองานแค่ครึ่งหนึ่ง' : `แต่ข้อนี้มีงาน ${size}`}`], [(low / k) * scale, () => `เอาเวลาที่เร็วสุด ${n(low)} หาร ${n(k)} แล้วคูณ ${half ? '1/2' : n(lots)} เหมือนทุกฝ่ายเร็วเท่ากันหมด`], [(high / k) * scale, () => `เอาเวลาที่ช้าสุด ${n(high)} หาร ${n(k)} แล้วคูณ ${half ? '1/2' : n(lots)} เหมือนทุกฝ่ายช้าเท่ากันหมด`],
        [low * scale, () => `คิดแค่ฝ่ายที่เร็วที่สุดทำคนเดียว ลืมอีกฝ่าย`], [half ? NaN : value / lots, () => `ลืมคูณจำนวนงาน ${n(lots)} งาน`], [value + 1, () => `${n(value + 1)} ${j.unit}ทำได้ ${n(all * (value + 1))} ชิ้น เกินงาน ${n(work)} ชิ้น`], [value - 1, () => `${n(value - 1)} ${j.unit}ทำได้ ${n(all * (value - 1))} ชิ้น ยังไม่ครบ ${n(work)} ชิ้น`], [value / 2, () => `ได้ ${n(value)} แล้วหารสองอีกครั้ง แต่ ${n(all)} ชิ้นต่อ 1 ${j.unit}นับรวมทุกฝ่ายแล้ว`], [2 * value, () => half ? `คิดงานเต็มทั้งงาน แต่เหลือแค่ครึ่งหนึ่ง` : `เอา ${n(all)} ชิ้นไปหารสองก่อน ทั้งที่ทุกฝ่ายทำพร้อมกัน`], [(high - low) * scale, () => `เอา ${n(high)} ลบ ${n(low)} แต่เวลาลบกันไม่ได้ ต้องคิดว่า 1 ${j.unit}ทำได้เท่าไร`],
      ),
      steps: [`แบ่งงาน 1 งานเป็น ${n(L)} ชิ้น เพราะหารด้วย ${listed(list)} ลงตัว`, each, half ? `เหลืองานครึ่งหนึ่ง ${n(L)} ÷ 2 = ${n(work)} ชิ้น` : `งานทั้งหมด ${n(lots)} × ${n(L)} = ${n(work)} ชิ้น`, `ใช้เวลา ${n(work)} ÷ ${n(all)} = ${n(value)} ${j.unit}`], trap: `หาก่อนว่า 1 ${j.unit}ช่วยกันทำได้กี่ชิ้น แล้วเอาไปหารงาน ${n(work)} ชิ้น อย่าเอาเวลามาเฉลี่ยกัน`,
    };
  }
  if (kind.startsWith('lots') || kind === 'half') return extra();
  need(Number.isInteger(t) && t >= 2);
  const trap = `ช่วยกันต้องเสร็จเร็วกว่าคนที่เร็วที่สุดซึ่งใช้ ${n(low)} ${j.unit} ถ้าได้มากกว่านี้แปลว่าผิด`.replace('คนที่', /เครื่อง|รถ/.test(X) ? 'ตัวที่' : /กลุ่ม|ทีม/.test(X) ? 'ฝ่ายที่' : 'คนที่'), k = list.length;
  if (kind === 'both' || kind === 'three') return {
    pattern: 'math.work-together', value: t, show, check, trap, stem: `${j.open} ${say(X, a)} ${say(Y, b)}${c === 0 ? '' : ` ${say(Z, c)}`} ถ้า${r.pick([`${j.help}ตั้งแต่ต้น จะ${j.done}ในกี่${j.unit}`, `${j.all(k === 2 ? 'สอง' : 'สาม')} ต้องใช้เวลากี่${j.unit}`])}`,
    slips: whole(
      [sum(list) / k, () => `เอาเวลามาเฉลี่ยกันได้ ${n(sum(list) / k)} แต่ช่วยกันต้องเร็วกว่า ${n(low)} ${j.unit}`], [low / k, () => `เอาเวลาที่เร็วสุด ${n(low)} หาร ${n(k)} เหมือนทุกฝ่ายเร็วเท่ากันหมด`], [sum(list) / (k * k), () => `เฉลี่ยเวลาได้ ${n(sum(list) / k)} แล้วหาร ${n(k)} แต่แต่ละฝ่ายเร็วไม่เท่ากัน`],
      [t / 2, () => `ได้ ${n(t)} แล้วหารสองอีกครั้ง แต่ ${n(all)} ชิ้นต่อ 1 ${j.unit}นับรวมทุกฝ่ายแล้ว`],
      [k === 2 ? high - low : (a * b) / (a + b), () => (k === 2 ? `เอา ${n(high)} ลบ ${n(low)} แต่เวลาลบกันไม่ได้ ต้องคิดว่า 1 ${j.unit}ทำได้เท่าไร` : `คิดแค่${X}กับ${Y} ลืม${Z}`)],
      [t + 1, () => `${n(t + 1)} ${j.unit}ทำได้ ${n(all * (t + 1))} ชิ้น เกินงาน ${n(L)} ชิ้น`], [t - 1, () => `${n(t - 1)} ${j.unit}ทำได้ ${n(all * (t - 1))} ชิ้น ยังไม่ครบ ${n(L)} ชิ้น`], [high / k, () => `เอาเวลาที่ช้าสุด ${n(high)} หาร ${n(k)} เหมือนทุกฝ่ายช้าเท่ากันหมด`], [sum(list), () => `เอาเวลามาบวกกัน ยิ่งช่วยกันต้องยิ่งเร็ว ไม่ใช่นานขึ้น`], [low, () => `${n(low)} ${j.unit}คือเวลาที่ทำฝ่ายเดียว ช่วยกันต้องเร็วกว่านี้`],
    ),
    steps: [pieces, each, `ใช้เวลา ${n(L)} ÷ ${n(all)} = ${n(t)} ${j.unit}`],
  };
  if (kind === 'sooner') { const saved = a - t; return {
    pattern: 'math.work-together', value: saved, show, check, trap: `${n(t)} ${j.unit}คือเวลาที่ช่วยกัน โจทย์ถามว่าเร็วขึ้นเท่าไร ต้องลบอีกครั้ง`, stem: `${j.open} ${say(X, a)} ${say(Y, b)} ถ้า${j.help} จะเสร็จเร็วกว่า${X}ทำฝ่ายเดียวกี่${j.unit}`.replace('ฝ่ายเดียว', get(/(คน|คัน|เครื่อง|กลุ่ม|ทีม)เดียว/.exec(j.alone) ?? ['คนเดียว'], 0)),
    slips: whole(
      [t, () => `${n(t)} ${j.unit}คือเวลาที่ช่วยกันทำ ยังไม่ได้เทียบกับ ${n(a)}`], [b - t, () => `นี่คือเร็วกว่า${Y}กี่${j.unit} โจทย์ถามเทียบกับ${X}`], [Math.abs(a - b), () => `เอาเวลาของสองฝ่ายมาลบกัน ต้องหาเวลาที่ช่วยกันก่อน`], [a / 2, () => `คิดว่าช่วยกันสองฝ่ายเร็วขึ้นครึ่งหนึ่งพอดี แต่สองฝ่ายเร็วไม่เท่ากัน`],
      [a - b / 2, () => `คิดว่าช่วยกันใช้เวลาครึ่งหนึ่งของ${Y} คือ ${n(b / 2)} ${j.unit}`], [saved + 1, () => `${n(a)} − ${n(t)} = ${n(saved)} ไม่ใช่ ${n(saved + 1)}`], [saved - 1, () => `${n(a)} − ${n(t)} = ${n(saved)} ไม่ใช่ ${n(saved - 1)}`], [a + t, () => `เอา ${n(a)} บวก ${n(t)} โจทย์ถามว่าเร็วขึ้นเท่าไร ต้องลบ`],
    ),
    steps: [pieces, each, `ช่วยกันใช้ ${n(L)} ÷ ${n(all)} = ${n(t)} ${j.unit}`, `เร็วขึ้น ${n(a)} − ${n(t)} = ${n(saved)} ${j.unit}`],
  }; }
  const whole2 = lcm(a, t), one = whole2 / t, mine = whole2 / a;
  return {
    pattern: 'math.work-together', value: b, show, check, trap: `เอาเวลา ${n(a)} กับ ${n(t)} มาลบกันไม่ได้ ต้องลบจำนวนชิ้นงานที่ทำได้ใน 1 ${j.unit}`, stem: `${j.open} ${say(X, a)} แต่ถ้า${X}กับ${Y}${j.help} จะเสร็จใน ${n(t)} ${j.unit} ${Y}${j.alone}กี่${j.unit}`,
    slips: whole(
      [a - t, () => `เอา ${n(a)} ลบ ${n(t)} แต่เวลาลบกันไม่ได้ ต้องลบจำนวนงานที่ทำได้ใน 1 ${j.unit}`], [2 * t, () => `คิดว่าสองฝ่ายเร็วเท่ากัน ถ้าเป็นแบบนั้น${X}ก็ต้องใช้ ${n(2 * t)} ${j.unit} แต่โจทย์บอก ${n(a)}`], [a + t, () => `เอา ${n(a)} บวก ${n(t)} แต่เวลาบวกกันไม่ได้ ต้องคิดว่า 1 ${j.unit}ทำได้เท่าไร`],
      [(a * t) / (a + t), () => `บวกงานของ${X}เข้าไปอีก ต้องลบออก เพราะงานที่ช่วยกันรวม${X}แล้ว`], [a, () => `${n(a)} ${j.unit}คือเวลาของ${X}`], [b + 1, () => `${n(b + 1)} ไม่พอดี งาน ${n(whole2)} ชิ้น ${Y}ทำได้${j.unit}ละ ${n(one - mine)} ชิ้น ใช้ ${n(b)} ${j.unit}`], [b - 1, () => `${n(b - 1)} ไม่พอดี งาน ${n(whole2)} ชิ้น ${Y}ทำได้${j.unit}ละ ${n(one - mine)} ชิ้น ใช้ ${n(b)} ${j.unit}`], [whole2 / one, () => `${n(t)} ${j.unit}คือเวลาที่ช่วยกัน ${Y}ทำเองต้องนานกว่านี้`],
    ),
    steps: [`แบ่งงานเป็น ${n(whole2)} ชิ้น เพราะหารด้วย ${n(a)} และ ${n(t)} ลงตัว`, `ช่วยกันได้${j.unit}ละ ${n(whole2)} ÷ ${n(t)} = ${n(one)} ชิ้น ${X}ได้ ${n(whole2)} ÷ ${n(a)} = ${n(mine)} ชิ้น`, `${Y}จึงได้${j.unit}ละ ${n(one)} − ${n(mine)} = ${n(one - mine)} ชิ้น ใช้เวลา ${n(whole2)} ÷ ${n(one - mine)} = ${n(b)} ${j.unit}`],
  };
}, ['work-together']);

// ---------------------------------------------------------------- more workers, fewer days

interface Crew { who: string; of: string; job: string; done: string; unit: 'วัน' | 'ชั่วโมง'; same: string; /** What happens when some of them stop: "รถขุดเสีย". */ gone: string; /** Believable numbers of them, and times. */ size: readonly [number, number]; time: readonly [number, number] }
export const CREWS: readonly Crew[] = [
  { who: 'คนงาน', of: 'คน', job: 'ปูพื้นอาคาร', done: 'ปูเสร็จ', unit: 'วัน', same: 'ทุกคนทำงานเร็วเท่ากัน', gone: 'คนงานลาออก', size: [3, 24], time: [3, 20] },
  { who: 'ชาวนา', of: 'คน', job: 'เกี่ยวข้าวในนาทั้งหมู่บ้าน', done: 'เกี่ยวเสร็จ', unit: 'วัน', same: 'ทุกคนเกี่ยวเร็วเท่ากัน', gone: 'ชาวนากลับบ้านไปก่อน', size: [10, 45], time: [4, 15] },
  { who: 'อาสาสมัคร', of: 'คน', job: 'จัดถุงยังชีพ', done: 'จัดเสร็จ', unit: 'ชั่วโมง', same: 'ทุกคนจัดเร็วเท่ากัน', gone: 'อาสาสมัครกลับไปก่อน', size: [4, 40], time: [2, 10] },
  { who: 'รถขุด', of: 'คัน', job: 'ขุดสระน้ำของหมู่บ้าน', done: 'ขุดเสร็จ', unit: 'วัน', same: 'ทุกคันขุดเร็วเท่ากัน', gone: 'รถขุดเสีย', size: [2, 8], time: [3, 20] },
  { who: 'เจ้าหน้าที่', of: 'คน', job: 'ตรวจคำขอที่ค้างอยู่', done: 'ตรวจเสร็จ', unit: 'วัน', same: 'ทุกคนตรวจเร็วเท่ากัน', gone: 'เจ้าหน้าที่ถูกย้ายไปแผนกอื่น', size: [3, 24], time: [3, 24] },
  { who: 'ช่างเย็บผ้า', of: 'คน', job: 'เย็บเสื้อกีฬาตามใบสั่ง', done: 'เย็บเสร็จ', unit: 'วัน', same: 'ทุกคนเย็บเร็วเท่ากัน', gone: 'ช่างเย็บผ้าลาออก', size: [3, 30], time: [3, 20] },
  { who: 'เครื่องจักร', of: 'เครื่อง', job: 'ผลิตน้ำดื่มตามใบสั่ง', done: 'ผลิตเสร็จ', unit: 'ชั่วโมง', same: 'ทุกเครื่องเร็วเท่ากัน', gone: 'เครื่องจักรเสีย', size: [2, 12], time: [4, 24] },
  { who: 'รถบรรทุก', of: 'คัน', job: 'ขนดินถมที่แปลงใหญ่', done: 'ขนเสร็จ', unit: 'วัน', same: 'ทุกคันขนได้เท่ากัน', gone: 'รถบรรทุกเสีย', size: [3, 20], time: [3, 20] },
  { who: 'พนักงาน', of: 'คน', job: 'นับสินค้าในโกดัง', done: 'นับเสร็จ', unit: 'ชั่วโมง', same: 'ทุกคนนับเร็วเท่ากัน', gone: 'พนักงานกลับบ้านไปก่อน', size: [3, 24], time: [3, 12] },
];
const workersDays = balancedTemplate('math.workers-days-2', 'math-rate', [1, 2, 3], (level) => (level === 1 ? (['days', 'days', 'people'] as const) : level === 2 ? (['days', 'people', 'more', 'sooner'] as const) : (['part', 'part', 'more', 'sooner'] as const)), (r, level, kind): Problem => {
  const t = r.pick(CREWS), w = r.int(t.size[0], level === 1 ? Math.min(16, t.size[1]) : t.size[1]), d = r.int(t.time[0], level === 1 ? Math.min(16, t.time[1]) : t.time[1]), job = w * d;
  const open = `${t.who} ${n(w)} ${t.of} ${t.job}เสร็จใน ${n(d)} ${t.unit}`, size = `งานทั้งหมด ${n(w)} × ${n(d)} = ${n(job)} แรง (1 แรงคือ 1 ${t.of}ทำ 1 ${t.unit})`, trap = `${t.who}มากขึ้น เวลาต้องน้อยลง ให้คูณหาปริมาณงาน ${n(job)} ก่อน แล้วค่อยหาร`;
  if (kind === 'part') {
    const x = r.int(1, d - 2), up = r.chance(0.5), k = r.int(1, up ? 2 * w : w - 2), now = up ? w + k : w - k, left = w * (d - x), value = left / now;
    need(now >= 2 && 2 * now >= w && 2 * now >= t.size[0] && now <= t.size[1] && Number.isInteger(value) && value >= 2 && value + x <= 1.5 * t.time[1]);
    return {
      pattern: 'math.workers-days', value, show: inUnit(t.unit), check: close(w * x + now * value, job), trap: `ทำไปแล้ว ${n(x)} ${t.unit} งานที่เหลือคือ ${n(left)} แรง ไม่ใช่ ${n(job)}`, stem: `${t.who} ${n(w)} ${t.of} ${t.job}เสร็จได้ใน ${n(d)} ${t.unit} แต่พอทำไปได้ ${n(x)} ${t.unit} ${up ? `มี${t.who}มาเพิ่มอีก ${n(k)} ${t.of}` : `${t.gone} ${n(k)} ${t.of}`} ถ้า${t.same} ต้องทำต่ออีกกี่${t.unit}จึงจะเสร็จ`,
      slips: whole(
        [job / now, () => `คิดเหมือนเพิ่งเริ่มงาน แต่ทำไปแล้ว ${n(x)} ${t.unit}`], [d - x, () => `คิดว่ายังมี${t.who} ${n(w)} ${t.of}เท่าเดิม แต่ตอนนี้มี ${n(now)} ${t.of}`], [value + x, () => `รวม ${n(x)} ${t.unit}ที่ทำไปแล้วเข้ามาด้วย โจทย์ถามว่าต้องทำต่ออีกเท่าไร`], [(now * (d - x)) / w, () => `เทียบกลับด้าน ${t.who}${up ? 'มากขึ้นต้องใช้เวลาน้อยลง' : 'น้อยลงต้องใช้เวลามากขึ้น'}`],
        [job / now - x, () => `หารงานทั้งหมดด้วย ${n(now)} แล้วค่อยลบ ${n(x)} แต่ช่วงแรกมีแค่ ${n(w)} ${t.of}`], [left / (up ? w - k : w + k), () => `เอา ${n(k)} ${t.of}ไป${up ? 'ลบ' : 'บวก'}กับ ${n(w)} แต่${t.who}${up ? 'มีมาเพิ่ม ต้องบวก' : 'เหลือน้อยลง ต้องลบ'}`], [left / k, () => `หารด้วย ${n(k)} ซึ่งเป็น${t.of}ที่${up ? 'เพิ่มมา' : 'หายไป'} ต้องหารด้วย ${n(now)} ${t.of}`], [value + 1, () => `${n(now)} × ${n(value + 1)} = ${n(now * (value + 1))} เกินงานที่เหลือ ${n(left)} แรง`], [value - 1, () => `${n(now)} × ${n(value - 1)} = ${n(now * (value - 1))} ยังไม่ครบงานที่เหลือ ${n(left)} แรง`],
      ),
      steps: [size, `ทำไปแล้ว ${n(w)} × ${n(x)} = ${n(w * x)} แรง เหลือ ${n(job)} − ${n(w * x)} = ${n(left)} แรง`, `ตอนนี้มี ${n(w)} ${up ? '+' : '−'} ${n(k)} = ${n(now)} ${t.of} ใช้ ${n(left)} ÷ ${n(now)} = ${n(value)} ${t.unit}`],
    };
  }
  const w2 = r.int(t.size[0], t.size[1]), d2 = job / w2; need(w2 !== w && Number.isInteger(d2) && d2 >= 2 && d2 <= 1.5 * t.time[1] && w2 !== d2 && w2 !== d);
  const check = w2 * d2 === w * d;
  if (kind === 'days') return {
    pattern: 'math.workers-days', value: d2, show: inUnit(t.unit), check, trap, stem: `${open} ถ้าใช้${t.who} ${n(w2)} ${t.of} และ${t.same} จะ${t.done}ในกี่${t.unit}`,
    slips: whole(
      [(w2 * d) / w, () => `เทียบตรง ๆ ว่า${t.who}${w2 > w ? 'มากขึ้น เวลามากขึ้น' : 'น้อยลง เวลาน้อยลง'} แต่ที่จริงต้องกลับกัน`], [d + w - w2, () => `${w2 > w ? 'เพิ่ม' : 'ลด'} ${n(Math.abs(w2 - w))} ${t.of} แล้ว${w2 > w ? 'ลด' : 'เพิ่ม'} ${n(Math.abs(w2 - w))} ${t.unit}เท่ากัน แต่ต้องคูณหาร ไม่ใช่บวกลบ`], [d, () => `${n(d)} ${t.unit}คือเวลาเดิมของ ${n(w)} ${t.of}`],
      [d2 + 1, () => `${n(w2)} × ${n(d2 + 1)} = ${n(w2 * (d2 + 1))} เกินงาน ${n(job)} แรง`], [d2 - 1, () => `${n(w2)} × ${n(d2 - 1)} = ${n(w2 * (d2 - 1))} ยังไม่ครบงาน ${n(job)} แรง`], [job / (w + w2), () => `หารด้วย ${n(w)} + ${n(w2)} = ${n(w + w2)} แต่ใช้แค่ ${n(w2)} ${t.of}`], [d + w2 - w, () => `${w2 > w ? 'เพิ่ม' : 'ลด'}${t.who} ${n(Math.abs(w2 - w))} ${t.of} แล้ว${w2 > w ? 'เพิ่ม' : 'ลด'}เวลา ${n(Math.abs(w2 - w))} ${t.unit}ด้วย ทั้งผิดทางและต้องคูณหาร`], [Math.abs(d - d2), () => `นี่คือเวลาที่ต่างจากเดิม โจทย์ถามเวลาทั้งหมด`],
    ),
    steps: [size, `${n(w2)} ${t.of}ช่วยกัน: ${n(job)} ÷ ${n(w2)} = ${n(d2)} ${t.unit}`],
  };
  if (kind === 'sooner') { const value = Math.abs(d - d2), early = d2 < d; return {
    pattern: 'math.workers-days', value, show: inUnit(t.unit), check, trap: `${n(d2)} ${t.unit}คือเวลาใหม่ โจทย์ถามว่าต่างจากเดิมกี่${t.unit}`, stem: `${open} ถ้าใช้${t.who} ${n(w2)} ${t.of} และ${t.same} จะเสร็จ${early ? 'เร็วขึ้น' : 'ช้าลง'}กี่${t.unit}`,
    slips: whole(
      [d2, () => `${n(d2)} ${t.unit}คือเวลาใหม่ ต้องลบกับเวลาเดิม ${n(d)}`], [Math.abs(w2 - w), () => `คิดว่า${t.who}ต่างไป ${n(Math.abs(w2 - w))} ${t.of} เวลาก็ต่างไป ${n(Math.abs(w2 - w))} ${t.unit} แต่ต้องคูณหาปริมาณงานก่อน`], [Math.abs((w2 * d) / w - d), () => `เทียบตรง ๆ แล้วเอาไปลบ แต่${t.who}มากขึ้นเวลาต้องน้อยลง`], [d, () => `${n(d)} ${t.unit}คือเวลาเดิม`],
      [value + 1, () => `${n(Math.max(d, d2))} − ${n(Math.min(d, d2))} = ${n(value)} ไม่ใช่ ${n(value + 1)}`], [value - 1, () => `${n(Math.max(d, d2))} − ${n(Math.min(d, d2))} = ${n(value)} ไม่ใช่ ${n(value - 1)}`], [d + d2, () => `เอาเวลาเดิมกับเวลาใหม่มาบวกกัน โจทย์ถามส่วนต่าง`],
    ),
    steps: [size, `${n(w2)} ${t.of}ช่วยกัน: ${n(job)} ÷ ${n(w2)} = ${n(d2)} ${t.unit}`, `${early ? 'เร็วขึ้น' : 'ช้าลง'} ${n(Math.max(d, d2))} − ${n(Math.min(d, d2))} = ${n(value)} ${t.unit}`],
  }; }
  const more = kind === 'more', value = more ? w2 - w : w2; need(!more || value >= 2);
  return {
    pattern: 'math.workers-days', value, show: inUnit(t.of), check, trap: more ? `${n(w2)} ${t.of}คือจำนวนทั้งหมด ต้องหัก ${n(w)} ${t.of}ที่มีอยู่แล้ว` : trap, stem: `${open} ${d2 < d ? 'ถ้าต้องการให้เสร็จใน' : 'ถ้ามีเวลาให้'} ${n(d2)} ${t.unit} และ${t.same} ต้อง${more ? `หา${t.who}มาเพิ่มอีก` : `ใช้${t.who}ทั้งหมด`}กี่${t.of}`,
    slips: whole(
      [more ? w2 : w2 - w, () => (more ? `${n(w2)} ${t.of}คือจำนวนทั้งหมดที่ต้องใช้ แต่มีอยู่แล้ว ${n(w)} ${t.of}` : `นี่คือจำนวนที่ต้องเพิ่ม โจทย์ถามจำนวนทั้งหมด`)], [Math.abs((w * d2) / d - (more ? w : 0)), () => `เทียบตรง ๆ ว่าเวลา${d2 < d ? 'น้อยลง ใช้' + t.who + 'น้อยลง' : 'มากขึ้น ใช้' + t.who + 'มากขึ้น'} แต่ที่จริงต้องกลับกัน`],
      [more ? Math.abs(d - d2) : w + d - d2, () => `${d2 < d ? 'ลด' : 'เพิ่ม'}เวลา ${n(Math.abs(d - d2))} ${t.unit} แล้ว${d2 < d ? 'เพิ่ม' : 'ลด'} ${n(Math.abs(d - d2))} ${t.of}เท่ากัน แต่ต้องคูณหาปริมาณงาน ${n(job)} ก่อน`], [w, () => `${n(w)} ${t.of}คือจำนวนที่มีอยู่แล้ว`], [value + 1, () => `${n(w2 + 1)} × ${n(d2)} = ${n((w2 + 1) * d2)} เกินงาน ${n(job)} แรง`], [value - 1, () => `${n(w2 - 1)} × ${n(d2)} = ${n((w2 - 1) * d2)} ไม่พอกับงาน ${n(job)} แรง`],
      [more ? w2 + w : w2 + 2, () => (more ? `เอา ${n(w)} ไปบวก ${n(w2)} ต้องลบออก` : `${n(w2 + 2)} × ${n(d2)} = ${n((w2 + 2) * d2)} เกินงาน ${n(job)} แรง`)], [job / (d + d2), () => `หารด้วย ${n(d)} + ${n(d2)} แต่มีเวลาแค่ ${n(d2)} ${t.unit}`],
    ),
    steps: [size, `ต้องเสร็จใน ${n(d2)} ${t.unit}: ${n(job)} ÷ ${n(d2)} = ${n(w2)} ${t.of}`, ...(more ? [`ต้องหาเพิ่ม ${n(w2)} − ${n(w)} = ${n(value)} ${t.of}`] : [])],
  };
}, ['workers-days']);

/** Replaced by math-classic-rate-3.ts. They stay as they are, so that questions already answered still open. */
export const classicRate: Template[] = [meeting, averageSpeed, workTogether, workersDays].map((t): Template => ({ ...t, retired: true }));
