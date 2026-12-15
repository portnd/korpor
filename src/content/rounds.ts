/** 2570 sittings from the signed OCSC announcements of 27 Nov 2569 (docs/research/01). */
export interface ExamRound { id: string; label: string; detail: string; date: string; apply: string; below: boolean; degree: boolean }

export const ROUNDS: readonly ExamRound[] = [
  { id: 'eexam-2570-mar', label: 'e-Exam ช่วงมีนาคม', detail: 'สอบ 26-28 มี.ค. 2570', date: '2027-03-27', apply: 'สมัคร 6-26 ม.ค. 2570', below: true, degree: true },
  { id: 'eexam-2570-apr', label: 'e-Exam ช่วงเมษายน', detail: 'สอบ 23-25 เม.ย. 2570', date: '2027-04-24', apply: 'สมัคร 6-26 ม.ค. 2570', below: true, degree: true },
  { id: 'eexam-2570-may', label: 'e-Exam ช่วงพฤษภาคม', detail: 'สอบ 28-30 พ.ค. 2570', date: '2027-05-29', apply: 'สมัคร 6-26 ม.ค. 2570', below: false, degree: true },
  { id: 'paper-2570', label: 'Paper & Pencil', detail: 'สอบ 25 ก.ค. 2570', date: '2027-07-25', apply: 'สมัคร 13 ม.ค.-2 ก.พ. 2570', below: true, degree: true },
];
export const UNDECIDED = 'undecided';
export const roundById = (id: string): ExamRound | undefined => ROUNDS.find((r) => r.id === id);
