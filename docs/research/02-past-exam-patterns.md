# 02. Past exam patterns: ก.พ. ภาค ก, 2560-2569

Research date: 15 Dec 2569 (2026). Data: `past-topic-counts.json` (341 rows, 31 source URLs, one row per source claim).

## 1. What this evidence is

- **OCSC (สำนักงาน ก.พ.) publishes neither past papers nor question counts per topic.** Its announcements give points only (100 / 50 / 50).
- Every count below is a candidate's memory or a tutor's template. The only official type signal is two **sample** papers, which are not past papers.
- Most tutor lists are identical. They probably copy each other, so agreement between them proves less than it seems to.
- **No per-topic counts were found for 2560 or 2566.** 2561 has section totals only. These cells are missing on purpose.
- No question text is copied here. We recorded types and patterns only.

## 2. The structure broke in 2563

| | Up to 2562 | From 2563 |
|---|---|---|
| Items reported | 85: general ability 40, ภาษาไทย 20, English 25 | 100: คิดวิเคราะห์ 50, English 25, ข้าราชการที่ดี 25 |
| เงื่อนไขสัญลักษณ์ | 5 | 10 |
| สดมภ์ (quantity comparison) | 5 | gone |
| ตรรกศาสตร์ as its own block | 5 | gone |
| ข้อบกพร่องทางภาษา / การใช้ภาษา | 5 | gone |
| Law and ethics | none | 25 |

Main source: [OpenDurian, old and new side by side](https://www.opendurian.com/news/gorpor_exam_info/), which cites the 2563 special round. The old format matches a [2559 candidate breakdown](https://pantip.com/topic/35366447).

**Do not train a forecast for 2570 on counts from before 2563.** They describe a different exam.

## 3. Best-supported counts, 2563-2569

"Tutors" are six separate sites: OpenDurian, ติวสอบกพ.com, GuruAcademy, Engineer Tutor, ครูเชียงราย and The Masters. "Candidate" is the one full first-hand breakdown, [e-Exam, 25 Apr 2568](https://pantip.com/topic/43608526).

| Topic (`slug`) | Count | Support | Confidence |
|---|---|---|---|
| อนุกรม (`series`) | 5 | 6 tutors, candidate, one 2569 paper set | High |
| คณิตทั่วไป (`math`) | 4-5 | 6 tutors, candidate | High for the block of 5 including operator |
| โอเปอเรเตอร์ (`operator`) | 0-1 | Conflict, see section 4 | Low |
| ตารางข้อมูล (`table`) | 5 | 6 tutors, candidate, one 2569 e-Exam video | High |
| เงื่อนไขสัญลักษณ์ (`symbolic`) | 10 | 6 tutors, 3 candidates (one undated) | High; the OCSC sample has 5 |
| เงื่อนไขภาษา (`puzzle`) | 5 | 6 tutors, candidate | High |
| อุปมาอุปไมย (`analogy`) | 5 | 6 tutors, candidate | High |
| เรียงประโยค (`ordering`) | 5 | 6 tutors, candidate | High |
| บทความสั้น-ยาว (`reading`) | 10 | 6 tutors, candidate | High for the total; the short/long split is unknown |
| Conversation | 5 | 6 tutors, candidate | High |
| Vocabulary | 5 | 6 tutors | Medium-high |
| Grammar / structure | 5 | 6 tutors | Medium-high |
| Reading (English) | 10 | 6 tutors, candidate | High |
| ระเบียบบริหารราชการแผ่นดิน (`admin-org`) | 6 (7 in one lineage) | 6 tutors | Medium |
| บริหารกิจการบ้านเมืองที่ดี (`good-gov`) | 6 | 6 tutors | Medium |
| วิธีปฏิบัติราชการทางปกครอง (`admin-procedure`) | 6 (5 in one lineage) | 6 tutors | Medium |
| มาตรฐานทางจริยธรรม (`ethics`) | 3 (one claim of 3-5) | 6 tutors | Medium |
| ละเมิดของเจ้าหน้าที่ (`tort`) | 2 (2-3) | 6 tutors | Medium |
| อาญา ตำแหน่งหน้าที่ราชการ (`criminal`) | 2 (1-2) | 6 tutors | Medium |

No candidate gave a full count per law, so the law split rests on tutors alone.

"High" means the sources agree. It does not mean OCSC has confirmed the number.

**No count was found** for separate blocks of cloze, error identification or data sufficiency. The 2570 syllabus wording does include data sufficiency (ความเพียงพอของข้อมูล), so it can still appear.

### The OCSC sample papers

We counted these from the headings of [test 1, below bachelor](https://job.ocsc.go.th/portal/mock-exam/test1.html) and [test 2, bachelor to master](https://job.ocsc.go.th/portal/mock-exam/test2.html). They are undated.

- Both hold 45 analytical items: ordering 5, passages 10, analogy 5, language conditions 5, symbol conditions 5, series 5, maths 5, data 5.
- English is 25: 5 / 5 / 5 / 10, the same as every report.
- Civics has only 2 and 3 illustrative items. They say nothing about weights.
- The gap from 45 to the reported 50 equals the extra 5 symbol-condition items that tutors report. That fits the tutors, but it is our reading.
- **Levels differ in format.** In the conditions blocks, the lower level judges one conclusion per item and the bachelor-master level judges two.
- The lower-level sample has one operator item (no. 38) inside the maths block. The other has none.

## 4. Conflicts between sources

| Point | Claim A | Claim B | Reading |
|---|---|---|---|
| Operator | 1 item, with maths 4: GuruAcademy 2564, Engineer Tutor 2565, ครูเชียงราย 2567. [GoodBrain](https://www.youtube.com/watch?v=1O6e2bRWLgA): "every year" | 0: two 2568 e-Exam candidates ([25 Apr](https://pantip.com/topic/43608526), [29 Mar](https://pantip.com/topic/43352839)) | Model as 0-1 inside a fixed block of 5. 2569 is unknown |
| Law split | 6/6/6, criminal 2, tort 2, ethics 3 (6 tutors) | 7/6/5, criminal 1, tort 3, ethics 3 (two Lemon8 pages for 2569, likely one text) | Keep A as the centre and allow 1 either way |
| First year with law | 2563 (OpenDurian, [Engineer Tutor, Jan 2020](https://www.engineer-tutor.com/score-ocsc-2563/)) | 2564 ([GuruAcademy](https://guruacademy.in.th/gpblog/pre-test-structure)) | 2563 is better supported |
| Thai items in 2562 | 20 (OpenDurian) | 25 ([a blog](https://alisjewel2.blogspot.com/2019/)) | 20 fits the 85-item total |
| Symbol conditions | 10 (all reports since 2563) | 5 (OCSC samples) | Use 10; the sample may be older |

## 5. Trends

1. **The template has looked frozen since 2563.** No source reports a block size changing from one year to the next, apart from operator and the disputed 2569 law split.
2. **No paper versus e-Exam difference in counts was found.** Question sets do differ by session, also [between morning and afternoon](https://pantip.com/topic/43082542).
3. **No count difference by level was found.** The OCSC samples suggest the difference is in format and difficulty.
4. **Some 2568 candidates called the exam harder**, with more maths and science and less like practice books. This is a small, self-selected group.
5. **Law leans towards applying a rule to a situation**, rather than recalling a section number, according to a 2568 candidate.
6. **Time is the common complaint**, mostly in the maths blocks.

## 6. Style notes by type

These come from partial recall and tutor opinion. Use them for variety in practice, not as probabilities.

**อนุกรม.** Find the next term. Recurring families: layered differences, growing multipliers, two interleaved sequences, powers, fractions, and sums of earlier terms. One 2568 candidate met 2 easy and 3 harder items. Reports from [22 May 2569](https://www.lemon8-app.com/@gunyaratseamthap/7643403486370021909?region=us) include doubling with a small constant, interleaving, and steadily changing differences. [Tutor pattern list](https://www.thaisc.com/5614).

**คณิตทั่วไป.** Topics recalled:
- 2561: distance and speed.
- 2564: HCF tiling, simple interest, substitution.
- 2568: ratio, percentage, VAT, net salary, exponents, HCF, average speed, fraction equations ([set 1](https://www.lemon8-app.com/@tutormath21/7501558234042810897?region=us), [set 2](https://www.lemon8-app.com/@tutormath21/7501558830225310224?region=th)).
- 2569: ratio, speed, inequality, counting from conditions, basic statistics.

**ตาราง.** One table with 5 items: totals, share of a whole, rate of change, ratio, rounding. A 2568 candidate had to derive missing cells first.

**เงื่อนไขสัญลักษณ์.** Letters linked by inequality signs, two conclusions per item at bachelor level. Some need a sign rearranged first. A 2568 candidate rated 3-4 of them hard.

**เงื่อนไขภาษา.** Grid puzzles that match people to things. Often called the easier conditions block.

**อุปมาอุปไมย.** Material, part and whole, function, opposite, similar quality.

**ภาษาไทย.** Ordering asks which sentence falls in a given position. Passages ask for the main idea, a summary or an inference.

**English.** One long conversation with gaps; synonyms in context; parts of speech and subject-verb agreement more than tenses; one letter, memo or e-mail plus one short article.

**Law points that tutors call recurring** ([GuruAcademy](https://guruacademy.in.th/gpblog/whats-law-test), [CivilGorpor](https://www.civilgorpor.com/posts/civil-law-free-exam)). Check each against the statute before writing a question; neither page is a legal source.
- `admin-org`: central, provincial and local structure; which bodies are juristic persons; which instrument sets up or dissolves an agency; acting versus delegated authority.
- `good-gov`: the seven goals, citizen-centred service, definitions, who is in charge of the decree.
- `admin-procedure`: what an administrative order is, conflict of interest, rights of the parties, the 15-day appeal, the 90-day limit on revoking a beneficial order.
- `tort`: when the agency is sued and when the official is, recourse against the official, time limits.
- `criminal`: matching conduct to offences such as embezzlement by an official, and the meaning of โดยทุจริต.
- `ethics`: the seven standards, who issues codes, the five-year review.

## 7. Source reliability

| Grade | Sources | Use |
|---|---|---|
| Best | Candidate posts with a sitting date (Pantip 2559, 2567, 2568) | Highest weight, but one person and one session each |
| Good | Tutor pages that name a round: OpenDurian 2563, ติวสอบกพ.com 2563, Engineer Tutor 2565, The Masters 2568 | Medium weight |
| Weak | Tutor templates, some written before the exam: GuruAcademy 2564, ครูเชียงราย 2567 | Low weight |
| Very weak | Lemon8 topic pages, probably machine-written | Lowest weight; one lineage in total |
| Official, but a sample | OCSC test 1 and test 2 | Evidence of which types exist, not of current counts |

Recall is thin. The [index of 2569 sets](https://www.roonpii.com/papers/ocsc-pak-kor/2569) holds roughly 9-20 recalled items per round out of 100, and people remember hard or odd items more easily.

## 8. Using the data

- Topic slugs match `topic` in `src/engine/taxonomy.ts`. Extra slugs with no skill behind them: `quantity-comparison`, `section-total`, `section-total-general`, `section-total-thai`. **Filter out `section-total*` before summing topics.**
- Each `note` starts with `[lineage:...]` and `[basis:...]`. Count a lineage once per year, since several lineages have more than one page.
- Basis values: `recall` (sat the exam or collected from those who did), `reported` (tutor, names a round), `template` (tutor, generic), `aggregate` (Lemon8), `sample` (OCSC).
- `level: "all"` usually means the source did not state a level. The note says so.
- `countMin: 0` and `countMax: 0` means a source said the type did **not** appear. A missing row means nothing is known.
- The 2559 rows are outside the requested range. They are kept as the old-format baseline.

## 9. How far a forecast can be trusted

| Question | Trust |
|---|---|
| How many items per block in 2570 | Good, **if OCSC keeps the format**. The 2570 announcements give no item counts |
| How the 25 law items split | Fair, about 1 either way for each law |
| Whether an operator item appears | Close to a coin toss |
| Which sub-topic or pattern appears | Weak. There is not enough recalled material for real probabilities |
| Which exact question appears | None. No honest method can do this |

- **The back-test will look better than it is.** Yearly rows repeat the same template, so "same as last year" will be almost perfect and very hard to beat. A good score mostly shows that tutors agree, not that the model predicts OCSC.
- Near-zero variance in the data is not certainty. Keep a minimum spread, and say that a format change like 2563 cannot be foreseen from these data.

**What would help most:** a short form for learners right after each 2570 sitting, asking only for the number of items per type and never for question text. The e-Exam runs 26 Mar to 30 May 2570 and the paper round is 25 Jul 2570 ([schedule](https://ocsc.govexampass.com/exam-guide-ocsc-2570), private site; see `01-official-exam-facts.md`).
