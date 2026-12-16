import type { Template } from '../item.ts';
import { CREWS, duos, jobs, rides, type Ride } from './math-classic-rate.ts';
import { clock, closingTimes, enoughBelow, soon, twoSpeeds } from './math-rate-more.ts';
import { close, get, inUnit, lcm, listed, n, NAMES, need, whole, type Problem } from './problem.ts';
import { quotedTemplate } from './quote.ts';

/** These take the place of the templates in math-classic-rate.ts, which stay as they were for questions already answered. */
const KM = 'กิโลเมตร', KMH = 'กิโลเมตรต่อชั่วโมง';
const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);

// ---------------------------------------------------------------- towards each other, or one behind the other

const meeting = quotedTemplate('math.meeting-3', 'math-rate', [2, 3], () => ['time', 'time', 'clock', 'place'] as const, (r, level, kind): Problem => {
  const p = r.pick(duos(r)), drawn = twoSpeeds(r, p.speed), chase = level === 3, [u = 0, v = 0] = chase && p.inOrder ? [...drawn].sort((x, y) => x - y) : drawn, t = r.int(2, p.most), gap = Math.abs(u - v), both = u + v;
  const change = chase ? gap : both, D = change * t, [slow, fast] = [Math.min(u, v), Math.max(u, v)], lead = u < v ? p.a : p.b, tail = u < v ? p.b : p.a, show = inUnit(p.time);
  need(u !== v && (kind !== 'clock' || p.time !== 'นาที' || t >= 5) && gap >= 2 && D <= (chase ? p.lead : p.longest) && fast <= 2 * slow && (kind !== 'clock' || p.time !== 'วัน') && (chase || p.time === 'ชั่วโมง' || Number.isInteger(D / gap)));
  const told = chase ? `${p.behind(lead, tail, n(D))} ${lead}${p.go}${p.pace(n(slow))} ${tail}${p.go}${p.pace(n(fast))}` : `${p.toward(n(D))} ${p.a}${p.go}${p.pace(n(u))} ${p.b}${p.go}${p.pace(n(v))}`;
  const when = chase ? `${tail}จะตามทัน` : p.time === 'วัน' ? 'จะมาบรรจบกัน' : 'จะพบกัน', step = chase ? `ไปทางเดียวกัน ทุก 1 ${p.time} ระยะห่างลดลง ${n(fast)} − ${n(slow)} = ${n(gap)} ${p.far}` : `เข้าหากัน ทุก 1 ${p.time} ระยะห่างลดลง ${n(u)} + ${n(v)} = ${n(both)} ${p.far}`;
  const trap = chase ? `ไปทางเดียวกันให้ลบความเร็ว ได้ ${n(gap)} ถ้าบวกจะได้ ${n(both)} ซึ่งใช้ตอนเข้าหากัน` : `เข้าหากันให้บวกความเร็ว ได้ ${n(both)} ถ้าลบจะได้ ${n(gap)} ซึ่งใช้ตอนไปทางเดียวกัน`, found = `ใช้เวลา ${n(D)} ÷ ${n(change)} = ${n(t)} ${p.time}`;
  const check = chase ? fast * t === slow * t + D : u * t + v * t === D;
  const times = closingTimes(chase ? { chase, u: slow, v: fast, a: lead, b: tail, gap: D, unit: p.time } : { chase, u, v, a: p.a, b: p.b, gap: D, unit: p.time });
  if (kind !== 'place') enoughBelow(r, t, times.map(([x]) => x), 2, 0.4);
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
      [y * t, () => `นี่คือระยะของ${other} คือ ${n(y)} × ${n(t)} โจทย์ถาม${who}`], [chase ? NaN : D / 2, () => `คิดว่าเจอกันตรงกลางพอดี แต่สองฝ่ายเร็วไม่เท่ากัน ${n(u)} กับ ${n(v)}`], [chase ? D : NaN, () => `${n(D)} คือระยะห่างตอนแรก แต่ระหว่างที่ไล่ตาม ${other}ยังไปต่อ`],
      [x * (t + 1), () => `นับเวลาเกินเป็น ${n(t + 1)} ${p.time}`], [x * (t - 1), () => `นับเวลาแค่ ${n(t - 1)} ${p.time}`], [chase ? x * t + D : NaN, () => `บวกระยะห่าง ${n(D)} เข้าไปอีก ทั้งที่รวมอยู่ใน ${n(x * t)} แล้ว`], [chase ? NaN : D, () => `${n(D)} คือทางทั้งหมด ซึ่งเป็นของสองฝ่ายรวมกัน`],
      [(x * D) / (chase ? both : gap), () => (chase ? `หาเวลาโดยบวกความเร็วเป็น ${n(both)} แต่ไปทางเดียวกันต้องลบ` : `หาเวลาโดยลบความเร็วเหลือ ${n(gap)} แต่เข้าหากันต้องบวก`)], [x, () => `นี่คือระยะใน 1 ${p.time} แต่ใช้ ${n(t)} ${p.time}`],
    ),
    steps: [step, found, `${who}ไปได้ ${n(x)} × ${n(t)} = ${n(x * t)} ${p.far}`],
  };
}, ['meeting']);

// ---------------------------------------------------------------- there and back

/** Speeds in steps of 1, for more pairs with a whole average. */
const between = ([from, to, step]: readonly [number, number, number]): number[] => Array.from({ length: (to - from) * step + 1 }, (_, i) => from * step + i).filter((v) => step < 10 || v % 10 === 0);
/** For each ride, the trips whose average is whole: with a distance that is given, and with one that has to be found. */
const ROUND = rides('').map((t: Ride) => {
  const pairs = between(t.speed).flatMap((a) => between(t.back ?? t.speed).map((b) => ({ a, b, L: lcm(a, b), M: (2 * a * b) / (a + b) }))).filter(({ a, b, M }) => a !== b && Math.max(a, b) <= (t.steep ?? 2.5) * Math.min(a, b) && Number.isInteger(M) && (t.faster === undefined || (t.faster === 'out') === a > b));
  const told = pairs.flatMap(({ a, b, L, M }) => Array.from({ length: 16 }, (_, i) => ({ a, b, d: ((i + 1) * L) / 2, M }))).filter(({ a, b, d }) => Number.isInteger(d) && d >= t.road[0] && d <= t.road[1] && d / Math.min(a, b) <= t.hours);
  // With no distance given, one that both speeds divide must be found by hand.
  const untold = pairs.filter(({ a, b, L }) => L <= 5 * Math.max(a, b)).map(({ a, b, L, M }) => ({ a, b, d: L, M }));
  return { told, untold };
});
const averageSpeed = quotedTemplate('math.average-speed-3', 'math-rate', [3, 4], (level) => (level === 3 ? (['told', 'told', 'told', 'told', 'told', 'untold'] as const) : (['untold', 'back', 'back', 'told'] as const)), (r, _level, kind): Problem => {
  const told = kind === 'told' || (kind === 'back' && r.chance(0.5)), from = told ? 'told' : 'untold', i = r.pick(ROUND.flatMap((x, k) => (x[from].length >= 8 ? [k] : []))), { a, b, d, M } = r.pick(get(ROUND, i)[from]), t = get(rides(r.pick(NAMES)), i), x = d / a, y = d / b, show = inUnit(KMH), [low, high] = [Math.min(a, b), Math.max(a, b)];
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

/** Times of two workers who finish together in a whole number of days, hours or slots of five minutes. */
const MATES = Array.from({ length: 59 }, (_, i) => i + 2).flatMap((a) => Array.from({ length: 59 }, (_, i) => [a, i + 2] as const)).filter(([a, b]) => a !== b && Number.isInteger((a * b) / (a + b)) && soon([a, b]) && Math.max(a, b) <= 4 * Math.min(a, b));
const workTogether = quotedTemplate('math.work-together-3', 'math-rate', [2, 3, 4], (level) => (level === 2 ? (['both', 'lots', 'lots', 'half'] as const) : level === 3 ? (['both', 'lots', 'sooner', 'sooner', 'other'] as const) : (['three', 'three', 'lots-three', 'other'] as const)), (r, level, kind): Problem => {
  const j = r.pick(jobs(r)), slots = j.unit === 'นาที' ? 5 : 1, most = Math.floor(j.longest / slots), least = Math.ceil(j.least / slots), some = (): number => r.int(least, most), triple = kind.endsWith('three'), free = triple || kind.startsWith('lots') || kind === 'half', lots = kind.startsWith('lots') ? r.int(2, 6) : 1;
  const [a, b] = (free ? [some(), some()] : r.pick(MATES.filter((m) => Math.max(...m) <= most && Math.min(...m) >= least))).map((x) => x * slots) as [number, number], c = triple ? some() * slots : 0, list = c === 0 ? [a, b] : [a, b, c], L = list.reduce(lcm), rates = list.map((x) => L / x), all = sum(rates), t = L / all, [X, Y, Z] = j.who, show = inUnit(j.unit);
  const low = Math.min(...list), high = Math.max(...list);
  need(new Set(list).size === list.length && soon(list) && high <= 4 * low);
  const check = close(sum(list.map((x) => t / x)), 1), say = (w: string, x: number): string => `${w}${j.alone} ${n(x)} ${j.unit}`, pieces = `แบ่งงานเป็น ${n(L)} ส่วน เพราะหารด้วย ${listed(list)} ลงตัว`, each = `1 ${j.unit} ทำได้ ${rates.map(n).join(' + ')} = ${n(all)} ส่วน`;
  /** Several jobs of the same size, or half a job: the same daily pieces, another amount of work. */
  function extra(): Problem {
    const half = kind === 'half', work = half ? L / 2 : L * lots, value = work / all, k = list.length, size = `${n(lots)} เท่า`; need(Number.isInteger(value) && value >= 2 && (j.unit === 'นาที' || value <= 60) && Number.isInteger(work));
    const slow = sum(list) / k, scale = half ? 0.5 : lots;
    return {
      pattern: 'math.work-together', value, show, check: close(sum(list.map((x) => value / x)), scale), stem: `${j.open} ${say(X, a)} ${say(Y, b)}${c === 0 ? '' : ` ${say(Z, c)}`} ${half ? `ตอนนี้งานเสร็จไปแล้วครึ่งหนึ่ง ถ้าจากนี้${j.all(k === 2 ? 'สอง' : 'สาม')}` : `ถ้า${j.lots(n(lots))} แล้ว${j.all(k === 2 ? 'สอง' : 'สาม')}`} จะ${half ? 'เสร็จทั้งหมดในอีก' : 'เสร็จใน'}กี่${j.unit}`,
      slips: whole(
        [slow * scale, () => `เอาเวลาของแต่ละฝ่ายมาเฉลี่ยได้ ${n(slow)} แล้วคูณ ${half ? '1/2' : n(lots)} แต่ช่วยกันต้องเร็วกว่านั้น`], [t, () => `นี่คือเวลาของงานเต็ม 1 งาน ${half ? `แต่ข้อนี้เหลืองานแค่ ${n(work)} ส่วน` : `แต่ข้อนี้มีงาน ${size}`}`], [(low / k) * scale, () => `เอาเวลาที่เร็วสุด ${n(low)} หาร ${n(k)} แล้วคูณ ${half ? '1/2' : n(lots)} เหมือนทุกฝ่ายเร็วเท่ากันหมด`], [(high / k) * scale, () => `เอาเวลาที่ช้าสุด ${n(high)} หาร ${n(k)} แล้วคูณ ${half ? '1/2' : n(lots)} เหมือนทุกฝ่ายช้าเท่ากันหมด`],
        [low * scale, () => `คิดแค่ฝ่ายที่เร็วที่สุดซึ่งใช้ ${n(low)} ${j.unit} ลืม${rates.length > 2 ? 'อีกสองฝ่าย' : 'อีกฝ่าย'}`], [half ? NaN : value / lots, () => `ลืมคูณจำนวนงาน ${n(lots)} งาน`], [work, () => `${n(work)} คือจำนวนส่วนของงาน ยังไม่ได้หารด้วย${j.unit}ละ ${n(all)} ส่วน`], [value / 2, () => `ได้ ${n(value)} แล้วหารสองอีกครั้ง แต่ ${n(all)} ส่วนต่อ 1 ${j.unit}นับรวมทุกฝ่ายแล้ว`], [2 * value, () => half ? `คิดงานเต็ม ${n(L)} ส่วน แต่เหลือแค่ ${n(work)} ส่วน` : `เอา ${n(all)} ส่วนไปหารสองก่อน ทั้งที่ทุกฝ่ายทำพร้อมกัน`], [(high - low) * scale, () => `เอา ${n(high)} ลบ ${n(low)} แต่เวลาลบกันไม่ได้ ต้องคิดว่า 1 ${j.unit}ทำได้เท่าไร`],
      ),
      steps: [`แบ่งงาน 1 งานเป็น ${n(L)} ส่วน เพราะหารด้วย ${listed(list)} ลงตัว`, each, half ? `เหลืองานครึ่งหนึ่ง ${n(L)} ÷ 2 = ${n(work)} ส่วน` : `งานทั้งหมด ${n(lots)} × ${n(L)} = ${n(work)} ส่วน`, `ใช้เวลา ${n(work)} ÷ ${n(all)} = ${n(value)} ${j.unit}`], trap: `หาก่อนว่า 1 ${j.unit}ช่วยกันทำได้กี่ส่วน แล้วเอาไปหารงาน ${n(work)} ส่วน อย่าเอาเวลามาเฉลี่ยกัน`,
    };
  }
  if (kind.startsWith('lots') || kind === 'half') return extra();
  need(Number.isInteger(t) && t >= 2);
  const trap = `ช่วยกันต้องเสร็จเร็วกว่าคนที่เร็วที่สุดซึ่งใช้ ${n(low)} ${j.unit} ถ้าได้มากกว่านี้แปลว่าผิด`.replace('คนที่', /เครื่อง|รถ/.test(X) ? 'ตัวที่' : /กลุ่ม|ทีม/.test(X) ? 'ฝ่ายที่' : 'คนที่'), k = list.length;
  if (kind === 'both' || kind === 'three') return {
    pattern: 'math.work-together', value: t, show, check, trap, stem: `${j.open} ${say(X, a)} ${say(Y, b)}${c === 0 ? '' : ` ${say(Z, c)}`} ถ้า${r.pick([`${j.help}ตั้งแต่ต้น จะ${j.done}ในกี่${j.unit}`, `${j.all(k === 2 ? 'สอง' : 'สาม')} ต้องใช้เวลากี่${j.unit}`])}`,
    slips: whole(
      [sum(list) / k, () => `เอาเวลามาเฉลี่ยกันได้ ${n(sum(list) / k)} แต่ช่วยกันต้องเร็วกว่า ${n(low)} ${j.unit}`], [low / k, () => `เอาเวลาที่เร็วสุด ${n(low)} หาร ${n(k)} เหมือนทุกฝ่ายเร็วเท่ากันหมด`], [sum(list) / (k * k), () => `เฉลี่ยเวลาได้ ${n(sum(list) / k)} แล้วหาร ${n(k)} แต่แต่ละฝ่ายเร็วไม่เท่ากัน`],
      [t / 2, () => `ได้ ${n(t)} แล้วหารสองอีกครั้ง แต่ ${n(all)} ส่วนต่อ 1 ${j.unit}นับรวมทุกฝ่ายแล้ว`],
      [k === 2 ? high - low : (a * b) / (a + b), () => (k === 2 ? `เอา ${n(high)} ลบ ${n(low)} แต่เวลาลบกันไม่ได้ ต้องคิดว่า 1 ${j.unit}ทำได้เท่าไร` : `คิดแค่${X}กับ${Y} ลืม${Z}ที่ทำได้${j.unit}ละ ${n(L / c)} ส่วน`)],
      [all, () => `${n(all)} คือจำนวนส่วนที่ทำได้ใน 1 ${j.unit} ต้องเอาไปหาร ${n(L)} ส่วน`], ...(k === 2 ? [] : ([[(a * c) / (a + c), () => `คิดแค่${X}กับ${Z} ลืม${Y}ที่ทำได้${j.unit}ละ ${n(L / b)} ส่วน`], [(b * c) / (b + c), () => `คิดแค่${Y}กับ${Z} ลืม${X}ที่ทำได้${j.unit}ละ ${n(L / a)} ส่วน`]] as const)), [L, () => `${n(L)} คือจำนวนส่วนของงาน ยังไม่ได้หารด้วย${j.unit}ละ ${n(all)} ส่วน`], [high / k, () => `เอาเวลาที่ช้าสุด ${n(high)} หาร ${n(k)} เหมือนทุกฝ่ายช้าเท่ากันหมด`], [sum(list), () => `เอาเวลา ${list.map(n).join(' + ')} มาบวกกัน ยิ่งช่วยกันต้องยิ่งเร็ว ไม่ใช่นานขึ้น`], [low, () => `${n(low)} ${j.unit}คือเวลาที่ทำฝ่ายเดียว ช่วยกันต้องเร็วกว่านี้`],
    ),
    steps: [pieces, each, `ใช้เวลา ${n(L)} ÷ ${n(all)} = ${n(t)} ${j.unit}`],
  };
  if (kind === 'sooner') { const saved = a - t; return {
    pattern: 'math.work-together', value: saved, show, check, trap: `${n(t)} ${j.unit}คือเวลาที่ช่วยกัน โจทย์ถามว่าเร็วขึ้นเท่าไร ต้องลบอีกครั้ง`, stem: `${j.open} ${say(X, a)} ${say(Y, b)} ถ้า${j.help} จะเสร็จเร็วกว่า${X}ทำฝ่ายเดียวกี่${j.unit}`.replace('ฝ่ายเดียว', get(/(คน|คัน|เครื่อง|กลุ่ม|ทีม)เดียว/.exec(j.alone) ?? ['คนเดียว'], 0)),
    slips: whole(
      [t, () => `${n(t)} ${j.unit}คือเวลาที่ช่วยกันทำ ยังไม่ได้เทียบกับ ${n(a)}`], [b - t, () => `เอา ${n(b)} ของ${Y}ลบ ${n(t)} โจทย์ถามเทียบกับ${X}ซึ่งใช้ ${n(a)} ${j.unit}`], [Math.abs(a - b), () => `เอา ${n(Math.max(a, b))} ลบ ${n(Math.min(a, b))} ต้องหาเวลาที่ช่วยกันก่อน`], [a / 2, () => `คิดว่าช่วยกันแล้วเหลือครึ่งหนึ่งของ ${n(a)} พอดี แต่สองฝ่ายเร็วไม่เท่ากัน`],
      [a - b / 2, () => `คิดว่าช่วยกันใช้เวลาครึ่งหนึ่งของ${Y} คือ ${n(b / 2)} ${j.unit}`], [(a - b) / 2, () => `คิดว่าช่วยกันใช้เวลาเฉลี่ย ${n((a + b) / 2)} ${j.unit} แล้วเอาไปลบจาก ${n(a)}`], [a, () => `${n(a)} ${j.unit}คือเวลาที่${X}ทำฝ่ายเดียว ยังไม่ได้ลบ ${n(t)}`], [all, () => `${n(all)} คือจำนวนส่วนที่ช่วยกันทำได้ใน 1 ${j.unit} ไม่ใช่เวลา`], [a + t, () => `เอา ${n(a)} บวก ${n(t)} โจทย์ถามว่าเร็วขึ้นเท่าไร ต้องลบ`],
    ),
    steps: [pieces, each, `ช่วยกันใช้ ${n(L)} ÷ ${n(all)} = ${n(t)} ${j.unit}`, `เร็วขึ้น ${n(a)} − ${n(t)} = ${n(saved)} ${j.unit}`],
  }; }
  need(soon([a, t]));
  const whole2 = lcm(a, t), one = whole2 / t, mine = whole2 / a;
  return {
    pattern: 'math.work-together', value: b, show, check, trap: `เอาเวลา ${n(a)} กับ ${n(t)} มาลบกันไม่ได้ ต้องลบจำนวนส่วนของงานที่ทำได้ใน 1 ${j.unit}`, stem: `${j.open} ${say(X, a)} แต่ถ้า${X}กับ${Y}${j.help} จะเสร็จใน ${n(t)} ${j.unit} ${Y}${j.alone}กี่${j.unit}`,
    slips: whole(
      [a - t, () => `เอา ${n(a)} ลบ ${n(t)} แต่เวลาลบกันไม่ได้ ต้องลบจำนวนงานที่ทำได้ใน 1 ${j.unit}`], [2 * t, () => `คิดว่าสองฝ่ายเร็วเท่ากัน ถ้าเป็นแบบนั้น${X}ก็ต้องใช้ ${n(2 * t)} ${j.unit} แต่โจทย์บอก ${n(a)}`], [a + t, () => `เอา ${n(a)} บวก ${n(t)} แต่เวลาบวกกันไม่ได้ ต้องคิดว่า 1 ${j.unit}ทำได้เท่าไร`],
      [(a * t) / (a + t), () => `บวก ${n(one)} + ${n(mine)} ส่วน ต้องลบ เพราะ ${n(one)} ส่วนรวมงานของ${X}ไว้แล้ว`], [a, () => `${n(a)} ${j.unit}คือเวลาของ${X}`], [whole2, () => `${n(whole2)} คือจำนวนส่วนของงาน ยังไม่ได้หารด้วย${j.unit}ละ ${n(one - mine)} ส่วน`], [one - mine, () => `${n(one - mine)} คือจำนวนส่วนที่${Y}ทำได้ใน 1 ${j.unit} ไม่ใช่เวลา`], [2 * a - t, () => `คิดว่าต่างจาก ${n(a)} อยู่ ${n(a - t)} ${j.unit}เท่ากับที่เร็วขึ้น แต่เวลาบวกลบกันไม่ได้`], [whole2 / one, () => `${n(t)} ${j.unit}คือเวลาที่ช่วยกัน ${Y}ทำเองต้องนานกว่านี้`],
    ),
    steps: [`แบ่งงานเป็น ${n(whole2)} ส่วน เพราะหารด้วย ${n(a)} และ ${n(t)} ลงตัว`, `ช่วยกันได้${j.unit}ละ ${n(whole2)} ÷ ${n(t)} = ${n(one)} ส่วน ${X}ได้ ${n(whole2)} ÷ ${n(a)} = ${n(mine)} ส่วน`, `${Y}จึงได้${j.unit}ละ ${n(one)} − ${n(mine)} = ${n(one - mine)} ส่วน ใช้เวลา ${n(whole2)} ÷ ${n(one - mine)} = ${n(b)} ${j.unit}`],
  };
}, ['work-together']);

// ---------------------------------------------------------------- more workers, fewer days

const workersDays = quotedTemplate('math.workers-days-3', 'math-rate', [1, 2, 3], (level) => (level === 1 ? (['days', 'days', 'people'] as const) : level === 2 ? (['days', 'people', 'more', 'sooner'] as const) : (['part', 'part', 'more', 'sooner'] as const)), (r, level, kind): Problem => {
  const t = r.pick(CREWS), w = r.int(t.size[0], level === 1 ? Math.min(16, t.size[1]) : t.size[1]), d = r.int(t.time[0], level === 1 ? Math.min(16, t.time[1]) : t.time[1]), job = w * d;
  const open = `${t.who} ${n(w)} ${t.of} ${t.job}เสร็จใน ${n(d)} ${t.unit}`, size = `งานทั้งหมด ${n(w)} × ${n(d)} = ${n(job)} แรง (1 แรงคือ 1 ${t.of}ทำ 1 ${t.unit})`, trap = `${t.who}มากขึ้น เวลาต้องน้อยลง ให้คูณหาปริมาณงาน ${n(job)} ก่อน แล้วค่อยหาร`;
  if (kind === 'part') {
    const x = r.int(1, d - 2), up = r.chance(0.5), k = r.int(1, up ? 2 * w : w - 2), now = up ? w + k : w - k, left = w * (d - x), value = left / now;
    need(now >= 2 && 2 * now >= w && 2 * now >= t.size[0] && now <= t.size[1] && Number.isInteger(value) && value >= 2 && value + x <= 1.5 * t.time[1]);
    return {
      pattern: 'math.workers-days-midway', value, show: inUnit(t.unit), check: close(w * x + now * value, job), trap: `ทำไปแล้ว ${n(x)} ${t.unit} งานที่เหลือคือ ${n(left)} แรง ไม่ใช่ ${n(job)}`, stem: `${t.who} ${n(w)} ${t.of} ${t.job}เสร็จได้ใน ${n(d)} ${t.unit} แต่พอทำไปได้ ${n(x)} ${t.unit} ${up ? `มี${t.who}มาเพิ่มอีก ${n(k)} ${t.of}` : `${t.gone} ${n(k)} ${t.of}`} ถ้า${t.same} ต้องทำต่ออีกกี่${t.unit}จึงจะเสร็จ`,
      slips: whole(
        [job / now, () => `เอางานทั้งหมด ${n(job)} แรงมาหาร แต่ทำไปแล้ว ${n(x)} ${t.unit}`], [d - x, () => `คิดว่ายังมี${t.who} ${n(w)} ${t.of}เท่าเดิม แต่ตอนนี้มี ${n(now)} ${t.of}`], [value + x, () => `รวม ${n(x)} ${t.unit}ที่ทำไปแล้วเข้ามาด้วย โจทย์ถามว่าต้องทำต่ออีกเท่าไร`], [(now * (d - x)) / w, () => `เทียบกลับด้าน ${t.who}${up ? 'เพิ่ม' : 'ลด'}จาก ${n(w)} เป็น ${n(now)} ${t.of} ต้องใช้เวลา${up ? 'น้อยลง' : 'มากขึ้น'}`],
        [job / now - x, () => `หารงานทั้งหมดด้วย ${n(now)} แล้วค่อยลบ ${n(x)} แต่ช่วงแรกมี ${n(w)} ${t.of}`], [left / (up ? w - k : w + k), () => `เอา ${n(k)} ${t.of}ไป${up ? 'ลบ' : 'บวก'}กับ ${n(w)} แต่${t.who}${up ? 'มีมาเพิ่ม ต้องบวก' : 'เหลือน้อยลง ต้องลบ'}`], [left / k, () => `หารด้วย ${n(k)} ซึ่งเป็น${t.of}ที่${up ? 'เพิ่มมา' : 'หายไป'} ต้องหารด้วย ${n(now)} ${t.of}`], [(w * x) / now, () => `เอางานที่ทำไปแล้ว ${n(w * x)} แรงมาหาร ต้องใช้งานที่เหลือ ${n(left)} แรง`], [x, () => `${n(x)} ${t.unit}คือเวลาที่ทำไปแล้ว`], [d, () => `${n(d)} ${t.unit}คือเวลาทั้งหมดถ้ามี ${n(w)} ${t.of}ตลอด`],
      ),
      steps: [size, `ช่วงแรกทำไปแล้ว ${n(w)} × ${n(x)} = ${n(w * x)} แรง`, `งานที่เหลือ ${n(job)} − ${n(w * x)} = ${n(left)} แรง`, `ต่อจากนี้มี ${n(w)} ${up ? '+' : '−'} ${n(k)} = ${n(now)} ${t.of} ใช้ ${n(left)} ÷ ${n(now)} = ${n(value)} ${t.unit}`],
    };
  }
  const w2 = r.int(t.size[0], t.size[1]), d2 = job / w2; need(w2 !== w && Number.isInteger(d2) && d2 >= 2 && d2 <= 1.5 * t.time[1] && w2 !== d2 && w2 !== d);
  const check = w2 * d2 === w * d;
  if (kind === 'days') return {
    pattern: 'math.workers-days', value: d2, show: inUnit(t.unit), check, trap, stem: `${open} ถ้าใช้${t.who} ${n(w2)} ${t.of} และ${t.same} จะ${t.done}ในกี่${t.unit}`,
    slips: whole(
      [(w2 * d) / w, () => `เทียบตรง ๆ ว่า${t.who}${w2 > w ? 'มากขึ้น เวลามากขึ้น' : 'น้อยลง เวลาน้อยลง'}จาก ${n(d)} ${t.unit} แต่ที่จริงต้องกลับกัน`], [d + w - w2, () => `${w2 > w ? 'เพิ่ม' : 'ลด'} ${n(Math.abs(w2 - w))} ${t.of} แล้ว${w2 > w ? 'ลด' : 'เพิ่ม'} ${n(Math.abs(w2 - w))} ${t.unit}เท่ากัน แต่ต้องคูณหาร ไม่ใช่บวกลบ`], [d, () => `${n(d)} ${t.unit}คือเวลาเดิมของ ${n(w)} ${t.of}`],
      [job / Math.abs(w2 - w), () => `หารด้วย ${n(Math.abs(w2 - w))} ซึ่งเป็น${t.of}ที่ต่างไปจากเดิม ต้องหารด้วยทั้งหมด ${n(w2)} ${t.of}`], [job / (w + w2), () => `หารด้วย ${n(w)} + ${n(w2)} = ${n(w + w2)} แต่ใช้แค่ ${n(w2)} ${t.of}`], [d + w2 - w, () => `${w2 > w ? 'เพิ่ม' : 'ลด'}${t.who} ${n(Math.abs(w2 - w))} ${t.of} แล้ว${w2 > w ? 'เพิ่ม' : 'ลด'}เวลา ${n(Math.abs(w2 - w))} ${t.unit}ด้วย ทั้งผิดทางและต้องคูณหาร`], [Math.abs(d - d2), () => `เอา ${n(Math.max(d, d2))} ลบ ${n(Math.min(d, d2))} ได้เวลาที่ต่างจากเดิม โจทย์ถามเวลาทั้งหมด`], [2 * d - d2, () => `เปลี่ยนเวลา ${n(Math.abs(d - d2))} ${t.unit}ผิดทาง ${t.who}${w2 > w ? 'มากขึ้น เวลาต้องน้อยลง' : 'น้อยลง เวลาต้องมากขึ้น'}`],
    ),
    steps: [size, `${n(w2)} ${t.of}ช่วยกัน: ${n(job)} ÷ ${n(w2)} = ${n(d2)} ${t.unit}`],
  };
  if (kind === 'sooner') { const value = Math.abs(d - d2), early = d2 < d; return {
    pattern: 'math.workers-days', value, show: inUnit(t.unit), check, trap: `${n(d2)} ${t.unit}คือเวลาใหม่ โจทย์ถามว่าต่างจากเดิมกี่${t.unit}`, stem: `${open} ถ้าใช้${t.who} ${n(w2)} ${t.of} และ${t.same} จะเสร็จ${early ? 'เร็วขึ้น' : 'ช้าลง'}กี่${t.unit}`,
    slips: whole(
      [d2, () => `${n(d2)} ${t.unit}คือเวลาใหม่ ต้องลบกับเวลาเดิม ${n(d)}`], [Math.abs(w2 - w), () => `คิดว่า${t.who}ต่างไป ${n(Math.abs(w2 - w))} ${t.of} เวลาก็ต่างไป ${n(Math.abs(w2 - w))} ${t.unit} แต่ต้องคูณหาปริมาณงานก่อน`], [Math.abs((w2 * d) / w - d), () => `เทียบตรง ๆ ได้ ${n((w2 * d) / w)} ${t.unit}แล้วเอาไปเทียบกับ ${n(d)} แต่${t.who}มากขึ้นเวลาต้องน้อยลง`], [d, () => `${n(d)} ${t.unit}คือเวลาเดิม`],
      [Math.abs(d - job / (w + w2)), () => `หารด้วย ${n(w)} + ${n(w2)} = ${n(w + w2)} ได้ ${n(job / (w + w2))} ${t.unit} แต่ใช้แค่ ${n(w2)} ${t.of}`], [(w2 * d) / w, () => `เทียบตรง ๆ ได้ ${n((w2 * d) / w)} ${t.unit} แต่${t.who}${w2 > w ? 'มากขึ้นเวลาต้องน้อยลง' : 'น้อยลงเวลาต้องมากขึ้น'}`], [d + d2, () => `เอา ${n(d)} กับ ${n(d2)} มาบวกกัน โจทย์ถามส่วนต่าง`],
    ),
    steps: [size, `${n(w2)} ${t.of}ช่วยกัน: ${n(job)} ÷ ${n(w2)} = ${n(d2)} ${t.unit}`, `${early ? 'เร็วขึ้น' : 'ช้าลง'} ${n(Math.max(d, d2))} − ${n(Math.min(d, d2))} = ${n(value)} ${t.unit}`],
  }; }
  const more = kind === 'more', value = more ? w2 - w : w2; need(!more || value >= 2);
  return {
    pattern: 'math.workers-days', value, show: inUnit(t.of), check, trap: more ? `${n(w2)} ${t.of}คือจำนวนทั้งหมด ต้องหัก ${n(w)} ${t.of}ที่มีอยู่แล้ว` : trap, stem: `${open} ${d2 < d ? 'ถ้าต้องการให้เสร็จใน' : 'ถ้ามีเวลาให้'} ${n(d2)} ${t.unit} และ${t.same} ต้อง${more ? `หา${t.who}มาเพิ่มอีก` : `ใช้${t.who}ทั้งหมด`}กี่${t.of}`,
    slips: whole(
      [more ? w2 : w2 - w, () => (more ? `${n(w2)} ${t.of}คือจำนวนทั้งหมดที่ต้องใช้ แต่มีอยู่แล้ว ${n(w)} ${t.of}` : `เอา ${n(w2)} ลบ ${n(w)} ได้จำนวนที่ต้องเพิ่ม โจทย์ถามจำนวนทั้งหมด`)], [Math.abs((w * d2) / d - (more ? w : 0)), () => `เทียบตรง ๆ ว่าเวลา${d2 < d ? 'น้อยลง ใช้' + t.who + 'น้อยลง' : 'มากขึ้น ใช้' + t.who + 'มากขึ้น'} ได้ ${n((w * d2) / d)} ${t.of} แต่ที่จริงต้องกลับกัน`],
      [more ? Math.abs(d - d2) : w + d - d2, () => `${d2 < d ? 'ลด' : 'เพิ่ม'}เวลา ${n(Math.abs(d - d2))} ${t.unit} แล้ว${d2 < d ? 'เพิ่ม' : 'ลด'} ${n(Math.abs(d - d2))} ${t.of}เท่ากัน แต่ต้องคูณหาปริมาณงาน ${n(job)} ก่อน`], [w, () => `${n(w)} ${t.of}คือจำนวนที่มีอยู่แล้ว`], [job / Math.abs(d - d2) - (more ? w : 0), () => `หาร ${n(job)} ด้วย ${n(Math.abs(d - d2))} ซึ่งเป็น${t.unit}ที่${d2 < d ? 'ลดลง' : 'เพิ่มขึ้น'} ต้องหารด้วย ${n(d2)} ${t.unit}`],
      [w2 + w, () => (more ? `เอา ${n(w)} ไปบวก ${n(w2)} ต้องลบออก` : `เอา ${n(w)} ไปบวก ${n(w2)} แต่ ${n(w2)} ${t.of}รวมของเดิมไว้แล้ว`)], [job / (d + d2), () => `หารด้วย ${n(d)} + ${n(d2)} แต่มีเวลาแค่ ${n(d2)} ${t.unit}`],
    ),
    steps: [size, `ต้องเสร็จใน ${n(d2)} ${t.unit}: ${n(job)} ÷ ${n(d2)} = ${n(w2)} ${t.of}`, ...(more ? [`ต้องหาเพิ่ม ${n(w2)} − ${n(w)} = ${n(value)} ${t.of}`] : [])],
  };
}, ['workers-days', 'workers-days-midway']);

export const classicRate3: Template[] = [meeting, averageSpeed, workTogether, workersDays];
