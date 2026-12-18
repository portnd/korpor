# How hard the paper is, 2568-2569

Research date: 18 December 2026. Three read-only searches: official and press pass rates, then the hardest recalled items of the analytical, English and law papers. Most item evidence is tutors retelling what candidates remembered; no question text is copied here, only the shape of an item and what made it hard.

## What it means for Korpor

- Few pass: about 2 to 8 in 100 of those who sat passed the paper in 2563-2566 (official counts of who sat). The paper is hard, and practice must be at least as hard.
- Since 18 December 2026 learners get no level 1 or 2 question (`MIN_LEVEL` in `src/engine/item.ts`), mocks are drawn from levels 3 to 5, and units that taught only basics are not offered.
- The features below define "exam-hard" per type. Where our generators do not yet make them, that is listed as a gap in the founder report of 18 December 2026.

---

# ก.พ. ภาค ก: how hard is it, and is it getting harder? (2563-2569)

Researched 18 Dec 2026 (2569). Read-only web research. No numbers invented: NOT FOUND means no source was found.

Labels:
- **OFFICIAL** = published by สำนักงาน ก.พ. itself (OCSC open-data catalog CSV, or an OCSC announcement quoted in news with the figure attributed to OCSC).
- **SECONDARY** = news, tutor, or politician figure, not traced to an OCSC document.
- "Eligible" = ผู้มีสิทธิสอบ (registered, admitted). "Sat" = ผู้เข้าสอบ (actually turned up). Most news "pass rates" divide by applicants/seats, not by people who sat. That understates the real rate by about 1.6x, because 35-70% of registrants never show up.

## 1. Paper & Pencil (the big annual national sitting, all levels ปวช-ปริญญาโท combined)

| Year | Sitting | Level | Eligible (registered) | Sat | Passed | Rate vs sat | Rate vs registered | Sources |
|---|---|---|---|---|---|---|---|---|
| 2563 | Paper & Pencil | all levels combined | 500,000 (OFFICIAL) | 320,452 (OFFICIAL, 64.09% turned up) | 13,604 (SECONDARY) | **4.25%** | 2.72% | Sat/eligible: OCSC catalog ds_10_2563.csv https://catalog.ocsc.go.th/dataset/ds10 ; passed: Prachachat 18 Sep 2566 https://www.prachachat.net/hilight-prachachat/news-1395855 and Thai PBS 4 Feb 2568 https://www.thaipbs.or.th/now/content/949 |
| 2564 | Paper & Pencil (held during COVID; results 4 Aug 2565) | all levels combined | 719,810 (OFFICIAL; news says 719,805) | 219,270 (OFFICIAL, only 30.46% turned up) | 11,349 (SECONDARY, attributed to OCSC announcement of 4 Aug 2565) | **5.18%** | 1.58% | ds_10_2564.csv (catalog above); passed: Prachachat (above); Daily News https://www.dailynews.co.th/news/1322950/ |
| 2565 | Paper & Pencil (results 27 Jan 2566) | all levels combined | 369,437 (OFFICIAL) | 209,742 (OFFICIAL, 56.77%) | 4,744 (SECONDARY, attributed to OCSC announcement) | **2.26%** | 1.28% | ds_10_2565.csv; passed: Prachachat, Thai PBS, Daily News 24 Jul 2569 https://www.dailynews.co.th/news/6054100/ . NOTE Prachachat and Thai PBS give 500,000 applicants for 2565: that is wrong; the OCSC CSV shows 369,437. |
| 2566 | Paper & Pencil (results announced 12 Sep 2566 per news) | all levels combined | 327,417 (OFFICIAL; news says 333,500 applicants) | 205,845 (OFFICIAL, 62.87%) | 15,485 (SECONDARY) | **7.52%** | 4.73% | ds_10_2566.csv; passed: Prachachat 18 Sep 2566 (above) |
| 2567 | Paper & Pencil (exam 25 Aug 2567, results 7 Nov 2567) | all levels combined | 384,906 applicants (SECONDARY; seats announced 380,000) | NOT FOUND (OCSC catalog stops at 2566) | 28,571 (SECONDARY; not confirmed as paper-only) | NOT FOUND | 7.42% | Thai PBS https://www.thaipbs.or.th/now/content/563467 ; Daily News 24 Jul 2569 (Pol.Col. Tawee Sodsong's table, "per สำนักงาน ก.พ.") |
| 2568 | Paper & Pencil (exam 3 Aug 2568, results 9 Oct 2568) | all levels combined | 450,000 applicants, all seats filled (SECONDARY, Matichon/Khaosod citing OCSC) | NOT FOUND | 19,488 (OFFICIAL figure in OCSC announcement as reported by Matichon and Khaosod) | NOT FOUND | 4.33% | Matichon 9 Oct 2568 https://www.matichon.co.th/local/news_5404437 ; Khaosod (LINE Today mirror) https://today.line.me/th/v3/article/yzY8Yez |
| 2569 | Paper & Pencil (exam 5 Jul 2569, results 15 Sep 2569) | all levels combined | 450,000 seats offered; NOT FOUND whether all filled | NOT FOUND | 23,831 (OFFICIAL figure per Bangkok Biz News citing OCSC) | NOT FOUND | 5.30% only if all 450,000 seats filled (unconfirmed) | Bangkok Biz News https://www.bangkokbiznews.com/news/news-update/1252083 ; Postjung 17 Sep 2569 https://board.postjung.com/1719437 |

By education level (ปวช / ปวส / ปริญญาตรี / ปริญญาโท) for any Paper sitting 2563-2569: **NOT FOUND**. OCSC lists passers by level in PDF name lists, but no source gives counts per level. The OCSC catalog once had a "DS12 ข้อมูลผู้สอบผ่าน" dataset (2563 only); it is no longer listed in the public API (only ds10 remains).

## 2. e-Exam (computer sittings, ปริญญาตรี and ปริญญาโท only, held in rounds of 5)

| Year | Sitting | Level | Seats / applicants | Sat | Passed | Rate | Source |
|---|---|---|---|---|---|---|---|
| 2567 | e-Exam rounds 1-5 (29-31 Mar 2567) | ป.ตรี + ป.โท | 161,440 seats for the year (SECONDARY) | NOT FOUND | NOT FOUND | NOT FOUND | PPTV 7 May 2567 https://www.pptvhd36.com/news/%E0%B8%AA%E0%B8%B1%E0%B8%87%E0%B8%84%E0%B8%A1/223296 |
| 2568 | e-Exam, all rounds | ป.ตรี + ป.โท | 181,170 seats for the year (SECONDARY) | NOT FOUND | NOT FOUND | NOT FOUND | guruacademy / news |
| 2569 | e-Exam rounds 1-5 (27-29 Mar 2569) | ป.ตรี + ป.โท | 243,117 applicants for the whole e-Exam year, 26 centres (SECONDARY, PPTV 13 Feb 2569) | NOT FOUND | 7,997 (OFFICIAL figure per OCSC announcement, reported by Thairath 15 May 2569) | NOT FOUND | https://www.thairath.co.th/news/society/2932951 ; applicants https://www.pptvhd36.com/news/%E0%B8%AA%E0%B8%B1%E0%B8%87%E0%B8%84%E0%B8%A1/268446 |
| 2569 | e-Exam rounds 6-10 (24-26 Apr 2569) | ป.ตรี + ป.โท | (in 243,117 above) | NOT FOUND | 5,790 (OFFICIAL figure per OCSC, Thairath 16 Jun 2569) | NOT FOUND | https://www.thairath.co.th/news/society/2939795 |
| 2569 | e-Exam rounds 11-15 (results 15 Jul 2569) | ป.ตรี + ป.โท | (in 243,117 above) | NOT FOUND | NOT FOUND | NOT FOUND | https://www.thairath.co.th/news/society/2946410 |
| 2563-2566 | e-Exam | ป.ตรี + ป.โท | NOT FOUND | NOT FOUND | NOT FOUND | NOT FOUND | OCSC posts a per-centre "สถิติผู้เข้าสอบ e-Exam ปีงบ 2567" (Nonthaburi centre only, PDF) https://www.ocsc.go.th/?p=106928&post_type=reports ; not read (PDF link not exposed) |

e-Exam pass rates cannot be computed for any year: no sat counts were found, and 2569 round 11-15 passer count is missing.

## 3. Per-subject failure statistics

**NOT FOUND** for 2563-2569. No OCSC or news source publishes which subject (analytical / English / laws) most people failed. Only opinion exists:
- 3 Aug 2558, MGR Online: the then Secretary-General of the Higher Education Commission linked falling pass rates (about 6-7%) partly to English; the ก.พ. Secretary-General said the exam should move toward analytical thinking. https://mgronline.com/specialscoop/detail/9580000087669
- OpenDurian (tutor, undated): "many candidates have historically failed English"; the law subject added in 2563 is new and harder to prepare for. https://www.opendurian.com/news/gorpor_exam_info/
- Tutor blogs call the quantitative part the hardest. Opinion, no data.

## 4. Statements that the exam got harder or easier

| Date | Who | What | Strength | Source |
|---|---|---|---|---|
| 2563 | สำนักงาน ก.พ. (format change, official) | New syllabus from 2563: analytical 60→50 items (math 35, Thai 15), English 25 (no separate English re-sit any more; 2563 last year TOEIC/IELTS could replace it), NEW subject "ความรู้และลักษณะการเป็นข้าราชการที่ดี" 25 items at 60% pass mark; total 85→100 items, 3 hours. | Official fact of change; difficulty effect is inference | OCSC news https://ocsc.go.th/?p=6083&post_type=news (blocked to fetch; summarised via OpenDurian https://www.opendurian.com/news/gorpor_exam_info/) |
| 4 Feb 2568 | "ติวเตอร์นอร์ท" (ธนาศาน สุภาษี), tutor, quoted by Thai PBS | ก.พ. is the highest-standard exam; pass rate about 4%; questions "get harder at a standard pace every year". | Single tutor opinion, no data | https://www.thaipbs.or.th/now/content/563467 |
| 3 Aug 2568 | Candidates on social media, reported by Matichon | 2568 paper exam felt hard; #กพ68 trended #1 on X; logic puzzles (age/truth-teller "แก๊งเจ๊อนงค์", "มด" question) most discussed. | Anecdotal, same day as exam | https://www.matichon.co.th/social/news_5305803 |
| 25 Apr 2568 | Pantip reviewer (e-Exam 2568) | Each topic gives 1-2 easy items, the rest harder. | Anecdotal | https://pantip.com/topic/43608526 |
| 17 Sep 2569 | Postjung writer "อเมริกาโน่ดำ" | "Cannot conclude 2569 was harder"; 23,831 alone is not enough. | Opinion | https://board.postjung.com/1719437 |
| 24 Jul 2569 | พ.ต.อ.ทวี สอดส่อง (Prachachat Party leader), Daily News | Uses ก.พ. table 2564-2568 (1.28%-7.42%) to argue a "natural" pass rate stays under about 7% (context: local-gov exam fraud). | Political, but numbers match OCSC CSV for 2564/2565 | https://www.dailynews.co.th/news/6054100/ |

No official OCSC statement was found saying any year 2563-2569 was harder or easier.

## 5. Reading the trend

- Hard numbers (OFFICIAL sat counts + passed counts) exist only for **2563-2566 paper**: 4.25%, 5.18%, 2.26%, 7.52% of those who sat. 2565 is the low point; 2566 the high point. No steady direction; it swings by a factor of 3 year to year.
- Using registrants as the base (the only base available for every year): 2.72, 1.58, 1.28, 4.73, 7.42, 4.33, (5.30 if 2569 seats filled). Again no monotonic trend: lowest 2564-2565 (right after the 2563 syllabus change and during COVID), highest 2567.
- If 2568 turnout matched 2563-2566 (57-64%), its rate vs sat would be roughly 6.8-7.6%. This is an estimate, not a measured figure.
- Raw passers per paper sitting: 13.6k, 11.3k, 4.7k, 15.5k, 28.6k, 19.5k, 23.8k. 2567-2569 are all above every 2563-2566 year.
- Conclusion: the evidence does NOT support "the exam is getting harder" since 2563. It points the other way since 2566, but 2567-2569 rates lack sat counts, and pass rate also moves with who sits, not only with paper difficulty. Pass marks have been fixed (60% analytical for ปวช-ป.ตรี, 65% ป.โท; 50% English; 60% laws), so rate changes reflect paper difficulty and candidate pool, not cutoff changes.
- What a learner faces: only about 1 in 15-40 of those who actually sit pass, and all three subjects must be passed separately.

## Gaps (NOT FOUND)
- Sat counts for paper 2567, 2568, 2569 (OCSC catalog ds10 stops at 2566; OCSC site blocks automated reading behind a bot check, which was not bypassed).
- Any per-level (ปวช/ปวส/ป.ตรี/ป.โท) passed or sat counts, any year.
- e-Exam passed counts for 2563-2568 and 2569 rounds 11-15; e-Exam sat counts for all years.
- Per-subject failure counts, any year.
- Whether 2567's 28,571 is paper-only or includes e-Exam (applicants 384,906 exceed the 380,000 paper seats announced, so the base may be mixed).

---

# What the hardest analytical items of 2566-2569 look like (ก.พ. ภาค ก)

Research date: 18 Dec 2026. Read-only. No question text is reproduced here. Each line describes how an item was built (its structure and twist), never the item itself.

## Sources and how much to trust them

The office (สำนักงาน ก.พ.) publishes no papers. Every "real" item below is a candidate's recall, retold by a tutor. Tutors often say they changed names or invented the conclusions they could not remember (ครูนุ๊ก in SCBreWbHLv4; Kerdpithak in teeJAosvrCo and B-Th-Ri-rVc). Treat each feature as "this kind of item appeared", not as an exact copy of the item.

Main sources (dates are YouTube publish dates; the exam round is named inside each entry):
- K = channel "ติวสอบ ก.พ. สอน ภาค ก. ออนไลน์" (@Kerdpithak). Its 2567 and 2568 descriptions list the recalled items; its 2569 descriptions do not, so I read the auto-transcripts.
- N = ครูนุ๊ก (@KruNookk), live-class transcripts.
- G = GURU Academy (พี่บัส).
- Transcripts were read in the built-in browser through YouTube's "Show transcript" panel. Auto-captions contain recognition errors.

Exam blueprint as the tutors describe it (K, "Speed Up ก.พ. ภาค ก. Season 2 Part 1", https://www.youtube.com/watch?v=skHnXatCFmY, 10 Dec 2026). The analytical subject has 50 items:
- series 5
- general math 4-5
- tables 5
- operation 0-1 (when there is none, general math gets the extra item)
- symbolic conditions 10
- language conditions 10
- analogy 5
- reading plus sentence ordering 15, of which sentence ordering is 5 items, 10 points (K, https://www.youtube.com/watch?v=fyJ0AGp0J-I, 31 Dec 2025)

For e-Exam 2569, K counts 4 general math items plus 1 operation (https://www.youtube.com/watch?v=B-Th-Ri-rVc, 21 Apr 2026).

---

## 1. อนุกรม (number series)

### (a) Size

- **2568:** 4-10 shown terms. Numbers run from fractions and decimals up to 4 digits (about 2,400-2,500).
- **2569 Paper:** answers reach 5 digits (about 11,700).
- Five items per round.

### (b) Twists in the hard items

**2568 e-Exam** (K, item lists in the descriptions):
- CRADQxDWw9g, 29 Mar 68
- 6ozCZxCECvQ, 29 Mar 68
- BNlESQqXJQc, 30 Mar 68
- ZWDDDzkLmDs, 26 Apr 68
- DHZxs8tXmOw, 27 Apr 68

What the hard ones do:
- **Two series interleaved** across 8-10 terms (odd and even positions follow different rules). In one, a sub-series has growing negative steps; in another, one sub-series rises while the other falls.
- **Fractions where the numerator and denominator follow separate rules.** Examples:
  - numerator differences grow by a constant while the denominator falls by matching steps
  - denominators of the form 3^n − 1
  - terms written as alternating squares and powers (a^2 over b^2, then c^5 over d^2, and so on)
  - a mix of whole numbers and fractions that are really one power pattern written in different forms
- **Differences that are themselves a series.** Examples:
  - differences that are geometric with a negative ratio (−5, +25, −125)
  - differences that alternate "×2, then +3"
- **Multipliers that alternate** (×3, ×4, ×3, ×4), so values climb into the thousands.
- **Geometric series with a changing divisor** (÷2, ÷4, ÷8).
- **A fractional ratio** (×3/5), so the next term is not a whole number.
- **"Sum of the two previous terms" series**, plus "×k minus a constant" (for example ×2 − 2).

**2569 Paper, 5 Jul 69 morning** (N, https://www.youtube.com/watch?v=BvregcK_24w, 8 Jul 2026). Five items:
- a sum-of-two-previous-terms series
- a long 9-10 term interleaved series. N's rule: 7 or more terms is usually interleaved or grouped ("กั้นห้อง")
- a second-level series. The differences grow ×5 each step, the terms jump from tens into thousands, and the answer has 5 digits. N spotted the multiplication from the size of the answer choices.
- a second series of the same second-level kind, this time with constant second differences (+8)

N says "ตีแฉก" (difference) series can appear twice in one round.

### (c) What candidates said

N said all five 2569 Paper items matched known types; on that round the hard part was the size of the numbers, not a new pattern.

### (d) New formats

None for series in 2568-2569.

---

## 2. คณิตศาสตร์ทั่วไป (general math)

### (a) Size

- 4-5 items.
- Mostly 2-3 steps.
- Ages: two ratio facts at two different times.

### (b) Twists

- **2568 e-Exam:**
  - equations with exponents (K EP.21, https://www.youtube.com/watch?v=s22OO_OeQjo, 21 Jul 2025)
  - equations with exponents and fractions (K EP.22, https://www.youtube.com/watch?v=8q86rKyL2OE, 28 Jul 2025)
- **2569 e-Exam, bachelor's and master's rounds** (K EP.16, B-Th-Ri-rVc):
  - speed, ages and equations appeared in every round
  - age items: "X is k times Y now; n years ago X was m times Y", one variable, linear equation
  - another age item used a past ratio and needed only a time shift (no equation)
- **2569 e-Exam, vocational round, 27 Mar 69** (K EP.3, https://www.youtube.com/watch?v=5ppCPKxEUtA, 28 Mar 2026). Easy, one-step items:
  - distance, speed and time
  - a three-way ratio given one share
  - total and difference to find a group
  - percent of a whole
  - a 2×2 linear system

  This round is the easy baseline, not the target.
- **Topics tutors taught right after the 2569 rounds** (inferred to have appeared; not confirmed as recalls):
  - discount that still leaves a profit (N, https://www.youtube.com/watch?v=F3xp_yigyf4, 2 May 2026)
  - mixtures (N, -lFLIDusXgs, about Sep 2026)
  - sets solved without equations (N, kzAgLsa8QXE, about Sep 2026)
  - counting "ตั้งแต่ vs ระหว่าง", the inclusive/exclusive fence-post trap (N, HwhUEpYrbE0, about Aug 2026)

### (c) What candidates said

One candidate (Pantip https://pantip.com/topic/43352839, written 30 Mar, most likely 2568) found the paper much more math- and science-heavy than before, and said it departed from past papers. A non-math candidate called it near impossible.

### (d) New formats

None.

---

## 3. โอเปอเรชัน (operations)

### (a) Size

- 0-1 items per round.
- Numbers are small (1-12).
- Nested items need 2-3 evaluations.

### (b) Twists

**Classic form (2567 and 2568): infer the hidden rule from two worked examples, then apply it.**
- 2567 e-Exam, 29-30 Mar 67 (K, https://www.youtube.com/watch?v=HFPzBEuvA-g, 31 Mar 2024). Three rounds, each with a different hidden rule. The results are not plain arithmetic of the inputs; for example, one round gave a result smaller than both inputs.
- 2568 e-Exam, May 68 (K EP.19, https://www.youtube.com/watch?v=VxMofNFCL1A, 15 Jul 2025). Six items:
  - results formed by joining digits (a 2-digit result built from two computed digits)
  - powers
  - "ab − a"-type rules
  - a "sum of inputs + 1"-type rule

  Each item gives only two examples, so more than one rule can fit them, and only one rule leads to an answer among the choices.

**New form, first set in e-Exam 2568** (K EP.18, https://www.youtube.com/watch?v=3z98PSFsrtM, 12 Jul 2025; K EP.20, https://www.youtube.com/watch?v=yQ94lhjmPFY, 17 Jul 2025):
- The operator is defined algebraically (for example a*b = ab − a − b, or a square of a difference).
- The question nests it: (x*y)*z, or x*(y*z).
- Or it composes it with a second defined function, f(x*y, y*x).
- The asymmetry of the operator is the trap: x*y and y*x differ.

### (c) What candidates said

The 2568 Pantip writer said operations did not appear in their round at all.

### (d) New format

Algebraically defined operators with nesting and composition, from e-Exam 2568 (May-Jul 2025).

---

## 4. ตารางข้อมูล (table analysis)

### (a) Size

- One table, 5 items.
- Typically 5 categories (countries) × 4 years, plus a total row and a total column.
- Values are 4-5 digits (millions of baht).

### (b) Twists

**2569 "table with blanks"** (N, https://www.youtube.com/watch?v=tYYtAH8ECH4, 17 Mar 2026; a second part at https://www.youtube.com/watch?v=Hn2ODIS5NZs, 11 Apr 2026):
- Several cells are blank. A blank can be filled from any row or column that has only one blank, using the totals.
- **Chained derivation:** the hard item needs blank A, which needs blank B first. Both the row and the column of the target have 2-3 blanks.
- **Cross-item dependency:** one blank cannot be found from the table at all. A later item ("in year Y, country C grew 5% over Y−1") supplies it, and an earlier item needs that value. N found this in the exam room by working backward from the answer choices, and teaches it as "skip it and come back".
- **Silent reference to the total:** an item that names no country refers to the total row, which is itself blank and must be derived.
- Answers that need "% growth applied to a derived cell".

**2569 Paper, 5 Jul afternoon** (N, mentioned in BvregcK_24w):
- a trade-balance table (exports minus imports, with negative balances)
- candidates complained that "balance" (สมดุล) was unfamiliar this year

**Earlier years** (titles only, not confirmed as recalls): averages and average increase or decrease (N, RQTNbX9i3Nc, about 2025); rate of change (N, Ft5zkKRtsSs, 28 May 2026).

### (c) What candidates said

- Hardest: the underivable blank (2569).
- Most complained about: the trade-balance concept (2569 Paper).

### (d) New format

The table with blanks and total rows and columns, from 2569 e-Exam. N calls it "แนวใหม่" (new style).

---

## 5. เงื่อนไขสัญลักษณ์ (symbolic conditions)

### (a) Size

- 10 items, in two sets of 5 conclusions.
- About 7 letters (A to G).
- 2-3 premise lines, each a chain of 3-5 terms with =, >, <, ≥ and ≤ mixed.

### (b) Twists

**2569 hard style** (N, https://www.youtube.com/watch?v=lLW5CXnk7YM, 24 Jun 2026; N says this kind "เคยออกสอบ" and that a candidate sent it in):
- Premise terms are sums with coefficients (for example a slot holding "F + G" or "2B").
- Conclusions combine letters, such as "2F + 4G < 3A".
- Some conclusions have subtraction, so negative terms must be moved across the sign before comparing. N calls this the trap.
- Solving means pairing letters across different lines through a shared linking term.
- The "=" sign gives way to the strict sign.

**25 Apr 69 morning e-Exam: "linking terms that are hard to see"** (N, https://www.youtube.com/watch?v=JRaAirJhUnc, 26 Apr 2026). Five items took about 60 minutes of explanation; the letter that links two lines is not obvious.

**Other twists:**
- reversed-sign conclusions (N, https://www.youtube.com/watch?v=qw7hzGcUizU, 7 Jun 2026)
- symbolic conditions with fractions (N, KcbrJB5EcTo, about 2025)
- a 2568 round called "ระดับโหด" (brutal) (N, https://www.youtube.com/watch?v=okW2LW2aTbk, 12 Apr 2025)

### (c) What candidates said

- ครูนุ๊ก's video calls it the item "many say is hard" (24k views).
- The 25 Apr 69 "hard linking term" item was N's most-viewed answer video in this area (34k views).

### (d) New format

None official. The coefficient-and-sum style is the frontier in 2569.

---

## 6. เงื่อนไขภาษา (word logic)

### (a) Size

- 10 items.
- Grid form: 6 people × 6 lines × 6 places, or a second set with 5 sports.
- New syllogism form: about 5-7 premises and about 5-10 statements to judge.

### (b) Twists

**2569 Paper, 5 Jul** (G, https://www.youtube.com/watch?v=tSmv5GsTEYg, 7 Jul 2026):
- A 6×6×6 grid where some conditions talk about a fourth, hidden attribute (the region of Thailand) instead of the province.
- Solving needs outside knowledge of which province lies in which region; one province is in the West, not the Central region.
- Two pairs are left interchangeable, so several items are correctly answered "ไม่แน่ชัด" (cannot be determined).
- The tutor rated the second (sports) set of the same paper harder.

**2569 e-Exam, 29 Mar, bachelor's and master's round: new syllogism format** (K EP.8, https://www.youtube.com/watch?v=teeJAosvrCo, 31 Mar 2026; N, https://www.youtube.com/watch?v=SCBreWbHLv4, 20 Apr 2026, plus EP2 ifjbB320hYI):
- No grid to fill. You judge statements as true, false or undetermined, from premises that use ทุก (all), บาง (some), ไม่ (not) and เกือบทุก (almost all).
- The premises are about basic science classes (which animals breathe with what, which have scales, which live in salt water) or about occupations (accountants, honest people, punctual people, investors, marketers).
- The traps:
  - "บาง" (some) can be read in both directions, but "ทุก" (all) cannot
  - "X ไม่จบ Y" (X did not graduate in Y) means "ทุก X ไม่…" (no X…)
  - "almost all" does not settle any single member
  - world knowledge pulls against the premises; the two tutors disagree on at least one key, a dolphin-has-scales statement
- N: "this topic is the hardest and wastes the most time; some rounds it is very hard; if it is hard, skip it."
- K: the same science content appeared as an analogy in Paper 2568.

### (c) What candidates said

Students sent in the syllogism set because it surprised them; N's EP1 drew 44k views.

### (d) New format

The categorical-syllogism format, from 2569 e-Exam (29 Mar 69). Both tutors call it "รูปแบบใหม่ / แนวใหม่" (new format).

---

## 7. อุปมาอุปไมย (analogy)

### (a) Size

5 items, in two formats:
- A : B :: C : ? (pick the word)
- pick the choice pair whose relation matches the stem pair

### (b) Twists

From 2569 e-Exam (K published 12+ analogy episodes across rounds, Mar-May 2026; for example https://www.youtube.com/watch?v=ZSi5FobqPqo, 27 Mar 2026; https://www.youtube.com/watch?v=aQ0TnydmwaA, 25 May 2026):
- Distractor pairs share the stem's theme (writing surfaces, containers) but carry a different relation. For example, "replaces it for the same job" against "used side by side in a different setting".
- Old-versus-new framing misleads.
- Other relations tested:
  - tool and purpose
  - organism and food or habitat
  - degree or intensity (the walk/run kind)
  - science classification (Paper 2568)
- Direction and order of the relation matter (K's "arrow" method).

### (c) What candidates said

- K rated the 24 May 69 morning round the hardest and most complex, needing real knowledge.
- K says "many fail on this" (Speed Up, Dec 2026).

### (d) New formats

None. The difficulty rose through finer-grained relations.

---

## 8. เรียงประโยค (sentence ordering)

### (a) Size

5 items (10 points). Each has 4 chunks; the answer is one of 4 orders.

### (b) Twists

K (fyJ0AGp0J-I, 31 Dec 2025; Speed Up, 10 Dec 2026):
- Real chunks are long.
- They lack the tidy connective cues that practice books plant ("this word links to that word").
- Candidates can rarely even recall them.
- Ordering has to come from topic and logic flow (general, then specific; cause, then effect), not from matching connectives.

### (c)-(d)

No year-specific new format found.

---

## 9. บทความ / การอ่าน (reading)

### (a) Size

About 10 items: short-passage main idea, interpretation and conclusion.

### (b)-(c)

I found no 2568-2569 recall that describes passage length or topic. Tutors only say the Thai items are "long" (K, Speed Up, Dec 2026). **Gap: needs another source.**

---

## Candidate and outcome signals

- **Pantip, "รีวิวสอบ กพ E-Exam พร้อมข้อตำหนิไปยังผู้ออกข้อสอบ"** (https://pantip.com/topic/43352839, 30 Mar, probably 2568):
  - more math and science than before
  - a clear break from past papers and study books
  - fewer Thai items
  - operations absent that round
- **Postjung, 17 Sep 2569** (https://board.postjung.com/1719437): 23,831 people passed Paper 69 ภาค ก. No turnout figure or difficulty data, so "harder in 2569" cannot be shown.
- **Pantip and Lemon8 searches** through the search tool returned no 2569 threads; Pantip search itself is JavaScript-only. **Gap.**
- **Roonpii year pages** (https://www.roonpii.com/papers/ocsc-pak-kor/2569, /2568) are link directories with no item detail. They note that items are candidates' recall.

## Implications for writing original "exam-hard" items

All of the following are inferred from the features above:
- **Series:** two interleaved rules, or rules applied to the differences (×k, alternating operations); fractions whose numerator and denominator follow independent rules or disguised powers; answers in the 4-5 digit range; 8-10 terms.
- **Tables:** 5×4 with totals and 3-5 blanks; at least one item needs a two-step chain of blanks; one item is a derived ratio or % on a derived cell; one item quietly refers to the total; one item uses a concept such as net balance with negatives.
- **Operations:** algebraic definitions that are not symmetric, with nesting or composition; or rule-induction from two examples where a wrong rule also fits one example.
- **Symbolic conditions:** coefficients and sums in both premises and conclusions; subtraction in conclusions; the linking letter on a different line.
- **Language conditions:** a 6×6 grid with a hidden third attribute derived from conditions, and keys that include "undetermined"; plus syllogism sets with ทุก, บาง, ไม่ and เกือบทุก where the premises alone decide (avoid content where world knowledge conflicts with the premises).
- **Analogy:** distractors on the same theme with a near-miss relation.
- **Sentence ordering:** chunks without connective cues.

---

# What "exam-hard" looks like: English and law, ก.พ. ภาค ก 2566-2569

Research date: 18 December 2026 (2569). Read-only. No sign-ins, no bot checks bypassed.

## How this was gathered, and how far to trust it

- OCSC publishes no papers. Everything below is **candidates' recall, rebuilt by tutors**. Tutors say openly that they remember the options better than the stems and rewrite the rest. Treat each feature as "a tutor says an item of this shape appeared", not as the real item.
- Main evidence: auto-captions (YouTube "Transcript" panel, read in a normal browser) of dated tutor walkthrough videos. Descriptions and upload dates were read from the video pages.
- Secondary: Pantip candidate reviews; GuruAcademy and roonpii pages (mostly link lists or SEO text with no item detail; roonpii items sit in images that could not be read).
- **No question text is reproduced here.** Only item shapes, the grammar or legal point, the distractor logic and what tutors said about difficulty.
- Recall over-represents memorable (hard or odd) items. Tutors also sell courses, so "this was very hard" is partly marketing.

## Sources used (all accessed 18 Dec 2026)

| Id | Source | Date | Sitting covered |
|---|---|---|---|
| E1 | พี่แมง ป., "ติวเฉลยข้อสอบ อังกฤษ ก.พ. e-EXAM 69" https://www.youtube.com/watch?v=Pr3eMAh-Hk0 | uploaded 30 Mar 2026 | e-Exam, late Mar 2569 (recorded "the night after the exam") |
| E2 | Vipster, "ข้อสอบจริง (ก.พ. e-Exam เม.ย. 69)" https://www.youtube.com/watch?v=JN3903g8_6Q | 28 Apr 2026 | e-Exam, April 2569 |
| E3 | The Klazyc, "ข้อสอบจริงอังกฤษ E-Exam (25 April,2026)" https://www.youtube.com/watch?v=60dHsSNMwGU | 30 Apr 2026 | e-Exam 25 Apr 2569; the tutor sat the exam herself and rebuilt the full 25 items |
| E4 | พี่รวิ, "เฉลยละเอียด Reading ก.พ. 69" https://www.youtube.com/watch?v=dP2mZmkmyXY | 5 Jun 2026 | 2569 e-Exam (round not named) |
| E5 | พี่แมง ป., "ข้อสอบอังกฤษ ก.พ. ที่ออกบ่อยกว่า Tense อีก" https://www.youtube.com/watch?v=AqhRO18koqs | 23 Jun 2026 | tutor's statistics of recent papers |
| E6 | GURU Academy (ครูซัน), "เฉลยข้อสอบ ก.พ. Paper69 วิชาภาษาอังกฤษ" https://www.youtube.com/watch?v=mC3GzEXG804 | 10 Jul 2026 | Paper 5 Jul 2569, morning and afternoon, 10 items |
| E7 | GURU Academy (ครูแบงค์), "เฉลยข้อสอบ วิชา ภาษาอังกฤษ ก.พ. รอบ paper68" https://www.youtube.com/watch?v=h09EPafFdk8 | 8 Aug 2025 | Paper 2568, ปวส. and ป.ตรี, morning and afternoon, 15 items |
| P1 | Pantip, e-Exam 25 Apr 2568 review https://pantip.com/topic/43608526 | post undated; exam 25 Apr 2568 | e-Exam 2568 |
| P2 | Pantip, e-Exam 29 Mar 2568 review https://pantip.com/topic/43352839 | ~30 Mar 2568 | e-Exam 2568 |
| P3 | Pantip, Paper 25 Aug 2567 review https://pantip.com/topic/43082542 | undated | Paper 2567 afternoon |
| L1 | พี่แมง ป., "เฉลยข้อสอบ ก.พ. e-EXAM 69 วิชา กฎหมาย" https://www.youtube.com/watch?v=xUKoxYhWIrs | 2 Apr 2026 | e-Exam late Mar 2569 |
| L2 | GURU Academy (พี่เม), "เฉลยข้อสอบ ก.พ e-Exam รอบ 11-15 วิชากฎหมาย" https://www.youtube.com/watch?v=C63iPm6UlRw | 26 May 2026 | e-Exam 22-24 May 2569 |
| L3 | GURU Academy (พี่เม), "เฉลยข้อสอบ ก.พ. Paper69 วิชากฎหมาย" https://www.youtube.com/watch?v=N0ETSXdRcEc | 9 Jul 2026 | Paper 5 Jul 2569, morning and afternoon |
| L4 | พี่ขิม, "เฉลย กฎหมาย ก.พ.e-Exam69 ชุด 1" https://www.youtube.com/watch?v=hkH45JYfNOY | 8 Oct 2026 | e-Exam 2569, 12 items |
| L5 | The Masters (พี่นัท), "ข้อสอบจริง กฎหมาย ก.พ. 69 พ.ร.บ.ความรับผิดทางละเมิดฯ" https://www.youtube.com/watch?v=6Ars15r5ywE | 12 Oct 2026 | 2569, tort, 5 scenario items (description lists the sections) |
| L6 | GURU Academy (ครูแบงค์), "เฉลยข้อสอบ วิชา กฎหมาย ก.พ. รอบ paper68" https://www.youtube.com/watch?v=JF0RSzzO6_o | 15 Aug 2025 | Paper 2568 |
| R | Repo: `docs/research/03-law-sources.md` (amendment status checked on Krisdika and the Royal Gazette, 15-16 Dec 2026) | | |

Not read (listed for follow-up): พี่ขิม e-Exam 2568 law by sitting (e.g. 29 Mar 2568 morning https://www.youtube.com/watch?v=d1TbgnQRsAA , 30 Mar 2568 morning https://www.youtube.com/watch?v=Rk5qEsknrsE ), พี่ขิม e-Exam 2569 law set 2 https://www.youtube.com/watch?v=4G8DQiRykyI , GURU e-Exam 2568 English set 1 https://www.youtube.com/watch?v=pXEDeAO9qMs , The Klazyc long walkthroughs. No 2566 recall was found that describes English or law items.

---

## 1. ENGLISH (conversation 5, vocabulary 5, grammar 5, reading 10)

### 1.1 Format, confirmed again in 2569

- **Conversation:** one long dialogue with 5 gaps, not five short exchanges (E2, E3; E3 contrasts it with the police exam's short dialogues). 2569 situations recalled: a leaking pipe and calling a plumber (E2, April); talking about phone use and when something happened, and a job offer (E3, 25 Apr); a question whose answer is a job (E1, March).
- **Reading:** 2 passages x 5 items. Passage 1 is short: a letter, e-mail or notice (a resignation letter in April 2569, E2; a library's e-mail about a wrong book shipment on 25 Apr 2569, E3). Passage 2 is "quite long" (E2) or "very, very long" (E3): a general-interest article (World Obesity Day, E2; companies investing in staff training, with percentages, E3). E4 describes a short news-style passage on a tourist's improper behaviour at a temple.
- **Reading question types:** main idea, purpose of the letter, detail ("what did X do", "what will happen in month X"), cause ("why was the behaviour inappropriate"), a number or percentage from the text, current situation, and one **vocabulary-in-context item per passage** (bold word in E4; "closest meaning" of a word in E2 and E3).

### 1.2 Vocabulary level (CEFR guess)

- Most target words are **A2-B1, everyday or office words** (schedule/busy type, homework/assignment type, office words). A 2568 candidate called the level "about A2" (P1, e-Exam 25 Apr 2568). P3 (Paper 2567) said English was "not especially deep or difficult".
- The **1-2 items that separate candidates are B2**, and they are hard in a specific way (E6, Paper 2569; E3, e-Exam 2569):
  - **Four near-synonyms or same-field words, all of which fit the sentence grammatically**: e.g. four office "things" nouns where only one forms the fixed phrase with the head noun (supplies vs equipment vs instrument vs gear type). E6 says "many got this wrong because you have to think in two layers".
  - **A less common adjective of degree or risk** chosen among four unrelated adjectives (convenient, exhausted, occasional type). E6: "this is the item that ranks you".
  - **Prefix and suffix words** (in-, dis-, -ly) where the learner must build the meaning from the root (E6, "hard, many could not guess").
  - **Shades of meaning**: stress vs anxiety type pairs, connect/link/relate/engage type sets (E3). E3's tutor: the e-Exam "got harder, not in the words but in whether you understand each word's meaning and the context for using it".
  - **Paraphrase between passage and options**: options say "incorrect" where the text says "not correct", or "crucial" where the text says "essential"/"significant" (E3).

### 1.3 Grammar points that appeared

| Year, sitting | Point | Source |
|---|---|---|
| 2569 e-Exam Mar | there is / there are with an irregular plural noun (no -s); comparative vs superlative with "ever" | E1 |
| 2569 e-Exam Apr | first conditional; past passive with "by" and a past year; superlative with "in the world" | E2 |
| 2569 e-Exam 25 Apr | please + base verb; second vs third conditional and **unless**; superlative; **part of speech before "of"** (noun form among 4 forms of one root); **be likely + to-infinitive**, called "a bit hard" | E3 |
| 2569 Paper 5 Jul | some vs any in a question; noun + preposition collocation (demand + for type); many vs much with people; **-ing vs -ed participle adjective**; **past continuous interrupted by past simple** (when/while) | E6 |
| 2568 Paper | possessive adjective vs pronoun (my/mine type); did/could in questions; verb + gerund (enjoy type) vs **verb + object + to-infinitive** (force type); **each other vs one another**; among vs between; gerund after "one of the hobbies is"; compound noun vs possessive ("world city" type) | E7 |
| 2569 (stats) | **Parts of speech (word form) appear as often as tense or more**: adverb after verb + object; adjective inside "a highly ___ candidate" | E5 |

**Which were hard:**
- **Past continuous vs past simple with when/while** (E6, Paper 2569): the tutor calls it "very hard, bachelor level"; the memorised trick (when + past simple) gives the right answer only about half the time; the learner has to see which action was in progress and which interrupted.
- **Verb patterns with an object** (force somebody to do) and **each other vs one another** (E7, Paper 2568): "not hard if you know it, but you either know it or you don't".
- **be likely to + verb**, **unless**, **part of speech by position** (E3, e-Exam 2569).
- **Participle adjectives** (a barking dog type vs a barked dog type), many got it right (E6).

### 1.4 Did it get harder by year?

- **2567:** Paper candidate: "not especially deep or difficult" (P3).
- **2568:** e-Exam candidate (29 Mar): the paper "deviated sharply from past patterns and the practice books" (P2). e-Exam candidate (25 Apr): vocabulary about A2; tense at most one item; agreement and parts of speech more common; reading 5 easier, 5 harder, do short passages first (P1). Paper tutor: grammar "not harder, but the core topics (tense, passive, relative pronoun, question tag) mostly went to the e-Exam rounds; the Paper asked secondary topics instead" (E7).
- **2569:** e-Exam tutor: "the e-Exam has become harder", in word nuance and context, not rare words (E3). The e-Exam reading had one very long article. Paper tutor: most items A2-B1, with 2-3 B2 items that separate the top (E6). E4 called its 2569 passage easy because options copy the text.
- **Reading:** e-Exam > Paper in length and paraphrase (E3 says "the Paper may be easier").
- **Level differences:** ปวส. papers were "clearly easier" than ป.ตรี in 2568 (E7).

---

## 2. LAW (ข้าราชการที่ดี, 25 items)

### 2.1 Item styles seen, with examples of the shape only

| Style | 2568-2569 examples (shape only) | Source |
|---|---|---|
| **Scenario classification**: decide which legal category a described act falls in | Official takes a department car home without permission and parks it outside, it is damaged: intent, ordinary negligence, gross negligence or force majeure? (e-Exam Mar 2569). Official keeps cash carelessly: negligence or gross negligence? (e-Exam 2569). | L1, L4 |
| **Scenario: who to sue, where, what to file** | Local body's land-filling floods a house: sue the body, sue the official, admin court, or "file a claim with the agency AND sue" (combined option is the key; many picked the single correct-looking option) (e-Exam May 2569). Five 2569 tort scenarios: acting under orders; off-duty doctor in own car; uncovered drain and heirs; recourse only for gross negligence; government car parked at home and hit. | L2, L5 |
| **Scenario: match conduct to a criminal offence** | Police officer threatens a suspect for money in return for not prosecuting: bribe-taking vs embezzlement vs extortion-type general offences (Paper Jul 2569; tutor calls it "a hot, disputed item", candidates cited a Supreme Court ruling). Toll collector tears up receipts and keeps the cash: embezzlement by an official; trap option omits "เจ้าพนักงาน" so it describes the ordinary-person offence ("many fell for it"). Fraud vs malfeasance (ม.157) vs corrupt exercise of office: "hard to separate". | L3, L2 |
| **Concepts outside the act** | District (อำเภอ) is which form: centralisation, **deconcentration** or decentralisation? These terms are political-science theory, not words in the 2534 act (e-Exam Mar 2569). Steps from agency manuals (issuing a receipt for a request) that are "not in the act". | L1 |
| **Word-play between near-identical terms** | "Annual action plan" vs "action plan": review period trap; candidates who memorised "5 years" picked it, but the question named the annual plan (e-Exam Mar 2569; also asked in 2564 per tutor). Who carries out the evaluation: independent evaluators vs ก.พ.ร., which only sets the criteria (Paper 2568). Definitions copied from the act with one word changed ("order" vs "order or rule") (e-Exam 2569). | L1, L6, L4 |
| **"Which is NOT"** | Not central administration (a municipality) (e-Exam 2569). Not a ส่วนราชการ under the good-governance decree (e-Exam May 2569 and Paper 2568). Not regional administration (Paper 2568). Not a political official (Paper 2568). Not a ground for reopening an administrative order (e-Exam May 2569, options paraphrase the grounds). Not an administrative order: a court's temporary-release order among licence, disciplinary and appeal decisions (Paper 2569). | L4, L2, L6, L3 |
| **Numbers** | Time limit extension after suing the wrong party (6 months from final judgment), with 3 months / 1 year / 6 months / 2 years as options (Paper 2569). Recourse limitation 1 year vs agency's own claim 2 years; claim decided in 180 days + up to 180; 90 days to go on (tort, 2569). Day-count item appeared only in some 2568 Paper sets ("I memorised day counts and they weren't in my set"). | L3, L5, L6 |
| **Direct recall** | Which instrument creates, renames or dissolves a department / district (พ.ร.ฎ. vs พ.ร.บ.); offices inside a ministry; acting for an absent minister's secretary or district chief (ปฏิบัติราชการแทน vs รักษาราชการแทน); a "new" item on which form overseas missions belong to (central) that "many got wrong because of the word 'overseas'". | L6, L3, L4, L2 |
| **Long options with identical tails** | Composition of the provincial good-governance committee: four long options that differ only in the first named post; test of who is an "outsider" (Paper 2569). Tutor: "a test of nerve: skip or read". | L3 |

### 2.2 Which acts and points were asked most

- **ระเบียบบริหารราชการแผ่นดิน 2534 carries the most items** (L6: "the act with the most items"). Recurring points: central / regional / local and what belongs where; which bodies are departments or juristic persons ("สำนักงาน...แห่งชาติ" ranks as a department); instruments for setting up, renaming and dissolving units; political vs ordinary officials; acting and delegated authority; provincial committees.
- **บริหารกิจการบ้านเมืองที่ดี 2546:** action plans (5-year vs annual, ม.16), evaluation (who evaluates), what counts as a ส่วนราชการ, review of laws and rules to repeal or update, which principles apply to local government.
- **วิธีปฏิบัติราชการทางปกครอง 2539:** what is an administrative order; exclusions (parliament, cabinet, constitutional bodies, courts); reopening grounds; an order issued by a barred official stays in force until revoked; definitions.
- **ละเมิดของเจ้าหน้าที่ 2539:** in-duty vs off-duty (who is sued), gross negligence and recourse, claim to the agency vs court, time limits. 2569 recall has many tort scenarios (L1, L2, L4, L5), more than its 2-item share suggests.
- **อาญา ม.147-166:** matching conduct to 147 / 149 / 157, with distractors from general criminal law.
- **มาตรฐานทางจริยธรรม 2562:** **no dated recall of an ethics item was found** in these sources. GURU has only a "แนว" (practice) stream for ethics and criminal (https://www.youtube.com/watch?v=6iYA7uLJr9Y , 22 Apr 2026). This is a gap, not proof of absence.

### 2.3 What candidates and tutors found hardest

1. **Classifying fault**: negligence vs gross negligence vs intent (L1, L4). The act does not define the line. Tutors teach a reasonable-person test from court rulings.
2. **Knowledge outside the act**: centralisation / deconcentration / decentralisation; manual procedures (L1). L1's tutor: "you can memorise the act from cover to cover and still miss it".
3. **Near-identical terms and paraphrased options**: annual action plan vs action plan; evaluator vs criteria-setter; "order" vs "order or rule" (L1, L6, L4).
4. **Criminal items with distractors from outside ม.147-166**, and offences that differ by one element (official status, deceit vs threat) (L2, L3).
5. **Combined options** ("both 2 and 3") in tort (L2).
- 2568 trend: a 2568 e-Exam candidate said the law section is "analysis and scenarios, not memorising section numbers or dates" and they nearly failed it (P1). Paper 2568 law was **easier than the e-Exam** ("shorter, more direct stems", L6), apart from 2-3 problem items. e-Exam stems were longer (L6).

### 2.4 Amended law content

- **The good-governance decree as amended in 2562 (ฉบับที่ 2) is being tested.** The "annual action plan vs 5-year action plan" trap (e-Exam Mar 2569, L1; e-Exam 2569 set 1, L4) rests on ม.16 as rewritten in 2562 (R). The "review laws and rules to repeal or update them" item (L4) is close to ม.33 / 34, rewritten in 2562 (R). Check the exact section before writing items.
- **No recall names a provision of the admin-procedure amendments of 2562 (ฉบับที่ 2, 3)**, the criminal-code penalty change of 2560, or the code amendment of 2568 (ฉบับที่ 30).
- **Draft admin-procedure amendment** (Cabinet, Dec 2025) is not in the gazette (R). No item used it.
- Tort: the decree of 24 Nov 2569 lists agencies covered; it is not an amendment (R). Not tested in 2569 (it came after all sittings).

---

## 3. Limits

- Captions are machine Thai ASR; some words are garbled. Where a point was unclear it was left out.
- Many items are reconstructions; options are often more reliable than stems.
- Dates are YouTube upload dates; the sitting dates come from titles or descriptions.
- One tutor lineage (GURU Academy) supplies 4 of the 13 sources.
- No 2566 English or law item description was found.
