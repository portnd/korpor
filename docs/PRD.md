# Product Requirements Document: Korpor

Working name; the founder has not chosen the public brand name yet.
Version 1.0, 15 December 2026 (B.E. 2569). Owner: the founder.
Companion: [REQUIREMENTS.md](REQUIREMENTS.md) holds the numbered, testable requirements. Every agent reads both before doing any work.

## 1. The founder's order, in their own words

> ผลลัพธ์ที่ได้ หรือความสำเร็จของระบบนี้คือ ผู้ใช้งานต้องมีความรู้ความชำนาญจนสามารถ ทำข้อสอบวัดผล กพ ในครั้งต่อไปที่หน่วยงานราชการจัดสอบได้และผ่านการสอบ

> ให้มีความเข้าใจ ในทุกหลักสูตร ทุกวิชา และฝึกฝนจนเชี่ยวชาญขั้นเป็นเลิศ รวมทั้งระบบสามารถออกแบบ ข้อสอบ และประเมินแนวทางข้อสอบที่จะเกิดขึ้นในอนาคตให้แม่นยำที่สุด โดยใช้หลักความน่าจะเป็นจากข้อมูลในอดีตที่มีทั้งหมดในโลกอินเตอร์เน็ต

> นี่คือโครงการที่จริงจัง และสร้างเพื่อ launch platform แห่งโลกอนาคตการเรียน ที่มีประสิทธิภาพในการเรียนขั้นสูงสุด

> นี่ไม่ใช่ระบบหรือโปรแกรม ของบุคคลทั่วไป ที่จะทำออกมาง่ายๆ แบบไร้ความรับผิดชอบ หรือความตั้งใจ นี่คือ enterprise product ของโลกการศึกษายุคใหม่

## 2. What this means for every decision

**North star: the learner passes the real exam at the next sitting.** Not screen time, not questions answered, not streaks. When two choices compete, take the one that raises the chance of passing.

The founder's highest demands, in order:

1. **Real mastery in every subject.** The exam has three subjects and each has its own pass mark in the same sitting. A learner who is brilliant at two and weak at one fails. The product must never let a weak subject hide behind a high total.
2. **Correct content, without exception.** One wrong answer key teaches a wrong answer to everyone. Content that cannot be proved or verified does not ship.
3. **The most effective way to learn per minute.** Many candidates study around a job. The system decides what to study next from evidence, so no minute goes to what the learner already knows.
4. **The most accurate forecast the evidence allows.** Use all past data that can be found, state the probability, test it against years it has not seen, and show how sure it is.
5. **Enterprise quality.** Secure, tested, accessible, maintainable, ready to launch. Never a mock-up or a demo with fake buttons.

What it does not mean:

- **No promise to pass.** The product improves and measures the odds. It never says "การันตีสอบผ่าน".
- **No claim to know the actual questions.** The forecast covers topics, question types and difficulty. OCSC publishes no past papers, so a claim of "ข้อสอบหลุด" or "ตรงเป๊ะ" would be false, and illegal if it were true.
- **No invented numbers.** Every statistic shown to a learner is computed from stored data or has a source.

## 3. The exam we are preparing people for

Full detail and links: [research/01-official-exam-facts.md](research/01-official-exam-facts.md).

| | คิดวิเคราะห์ | ภาษาอังกฤษ | ข้าราชการที่ดี |
|---|---|---|---|
| Marks (official) | 100 | 50 | 50 |
| Pass mark, bachelor and below (official) | 60% | 50% | 60% |
| Pass mark, master (official) | 65% | 50% | 60% |
| Questions (reported by prep sites, not stated by OCSC) | 50 | 25 | 25 |

- Time: 3 hours. All three subjects must be passed in one sitting. The certificate does not expire.
- **2570 e-Exam:** apply 6-26 Jan 2570, sit 26 Mar-30 May 2570.
- **2570 paper:** apply 13 Jan-2 Feb 2570, sit 25 Jul 2570.
- Candidates may apply for both, which gives two chances a year. The product should tell them so.
- Few pass: 23,831 passed the 2569 paper round, from 450,000 applicants (5.3% of applicants, not of sitters).

## 4. Who it is for

| Learner | Situation | What they need |
|---|---|---|
| Working candidate | 30-60 minutes a day, tired, on a phone | A ready plan each day, short sessions, no setup |
| New graduate | Time but no method, first attempt | Foundations, then exam pace |
| Repeat candidate | Failed one subject, often by a few marks | To see exactly what cost them, and fix only that |
| Candidate below a degree, or with a master's | Same syllabus, different pass mark or round | Targets set to their level |

## 5. How a learner uses it

1. **Set the target.** Education level, exam round, minutes per day. Under one minute.
2. **Find the level.** An adaptive check of about 25 questions across the three subjects. Each answer changes the next question.
3. **See the truth.** Expected score per subject against the pass mark, the chance of passing today with its uncertainty, and what holds it down.
4. **Do today's plan.** One button. Reviews that are due, then the skill that raises the chance of passing most, then mixed practice. It fits the minutes the learner has.
5. **Learn properly.** New skill: a short lesson, a worked example, then questions that start within reach. Every answer is followed by the steps, the trap and the rule.
6. **Keep it.** Spaced review brings things back just before they fade.
7. **Sit a full mock.** 100 questions, 3 hours, real pass rules, drawn from the forecast. Then an analysis of marks lost, time lost and what to do next.
8. **Arrive ready.** Near the date, the plan shifts to mocks, pace and review.
9. **Report the real result.** The outcome calibrates the model for the next person.

## 6. The five engines

| Engine | What it does | Method |
|---|---|---|
| Question engine | Produces exam-style questions | Generators with a built-in solver for number, symbol, logic and table questions; written and independently checked questions for language, English and law |
| Ability engine | Knows what the learner can do, and how sure it is | Bayesian item-response model per subject, with a shared part and a part per skill; chance level 1 in 4; guesses flagged by the learner count as not knowing |
| Memory engine | Decides when to review | FSRS, 90% target recall, pulled in before exam day |
| Plan engine | Decides what to study next | Ranks skills by the rise in the log-chance of passing per minute |
| Forecast engine | Estimates the next paper | A mix of two cases, weighted by the observed yearly chance of a redesign: the paper keeps its design (recent counts repeat, weighted by age and source quality) or it is redesigned (any syllabus topic can take a share). 80% ranges and a back-test |

The chance of passing combines all of it: ability, its uncertainty, the forecast mix, question difficulty, and the three separate pass marks.

## 7. Forecast: the rules of honesty

- Evidence is secondary: candidates' and tutors' reports. Each figure keeps its source, year and type.
- The page shows expected questions per topic with a range, never a single "sure" number.
- The model is back-tested on held-out years against two simple rivals: equal shares, and "same as last year". If it does not beat them, the page says so.
- Every new sitting adds evidence. The forecast must be updatable by adding data, with no code change.

## 8. Measures of success

| Measure | Target | Why |
|---|---|---|
| Users who report passing, among users who sat | At least 3 times the public share of applicants who pass | The north star. Compare with care: applicants include no-shows |
| Predicted against actual pass rate | Within 10 points in each band once 200 outcomes exist | A probability must mean what it says |
| Wrong keys reported and confirmed | Under 1 in 2,000 questions, fixed within 24 hours | Trust |
| Learners with all three subjects above the pass mark two weeks before the exam | Rising each cohort | Leading measure |
| Retention on spaced reviews | 85-92% | Shows spacing is tuned |

Vanity numbers (sign-ups, minutes, questions answered) are never used as proof that the product works.

## 9. Release plan

| Release | Contents | Gate |
|---|---|---|
| **R1, this build** | The whole learner journey in section 5, five engines, starter bank, forecast, tests, runs locally | All P0 requirements pass |
| R2, private beta, before the March 2570 e-Exam | Hosting, e-mail verification and password reset, PDPA notice, outside subject experts review the bank, larger bank | Experts sign off; security review |
| R3, public launch | Payment if wanted, LINE reminders, installable app, support desk | Beta outcomes; founder's decision on price |
| R4 | Calibration from real results, papers B and C | 200 reported outcomes |

## 10. Risks

| Risk | Response |
|---|---|
| A wrong answer key | Solvers for generated questions, blind re-solving for written ones, a report button on every question; from R2, answer statistics that flag suspects |
| The law changes | Every law question links to a fact with its section and source, so one change finds every affected question |
| Estimated chances are not yet calibrated on real results | Say so on screen; collect outcomes |
| Copyright | Original questions and passages only |
| Mistaken for an official OCSC service | Clear statement on public pages; no state emblem |
| Learners give up | Short sessions, visible progress, honest numbers without scolding |

## 11. Decisions for the founder

Brand name and domain; price and free tier; who the outside subject experts are; hosting budget for R2.
