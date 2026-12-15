# Law sources and amendment status

Checked on 15 December 2026 (พ.ศ. 2569). Companion to `law-facts.json` (161 facts).

## How facts were checked

- Primary source: the consolidated text in the Office of the Council of State (Krisdika) law database, opened in a browser. Each law below showed as the latest consolidated version and still in force.
- Second source: an independent copy (drthawip, Thai Wikisource, legardy, or a gazette PDF). Numbers (days, years, baht, fractions) were compared with it.
- `verified: true` means the fact was supported by those texts. It does not mean a lawyer reviewed it.
- `trapTh` is our own teaching note about likely confusion. Its legal content was checked the same way, but the claim that candidates confuse a point is editorial judgement.
- Facts are paraphrased. When a question turns on exact wording, open the section first.

## Status of each law

| lawKey | Law | Latest amendment on Krisdika | Facts |
|---|---|---|---|
| admin-org | พ.ร.บ.ระเบียบบริหารราชการแผ่นดิน พ.ศ. 2534 | ฉบับที่ 8 พ.ศ. 2553 | 39 |
| good-gov | พ.ร.ฎ.ว่าด้วยหลักเกณฑ์และวิธีการบริหารกิจการบ้านเมืองที่ดี พ.ศ. 2546 | ฉบับที่ 2 พ.ศ. 2562 (gazette 30 เม.ย. 2562) | 34 |
| admin-procedure | พ.ร.บ.วิธีปฏิบัติราชการทางปกครอง พ.ศ. 2539 | ฉบับที่ 3 พ.ศ. 2562 (gazette 27 พ.ค. 2562) | 38 |
| tort | พ.ร.บ.ความรับผิดทางละเมิดของเจ้าหน้าที่ พ.ศ. 2539 | None | 15 |
| criminal | ประมวลกฎหมายอาญา ม.1(16), ม.147-166 | Code: ฉบับที่ 30 พ.ศ. 2568. Penalties in ม.147-166: ฉบับที่ 26 พ.ศ. 2560 | 19 |
| ethics | พ.ร.บ.มาตรฐานทางจริยธรรม พ.ศ. 2562 | None | 11 |
| ethics | ประมวลจริยธรรมข้าราชการพลเรือน (gazette 20 พ.ค. 2564) | No replacement found | 5 |

## Sources

Krisdika base: `https://searchlaw.ocs.go.th/council-of-state/#/public/doc/`

- **admin-org**: Krisdika `NDRNRnR5SEZtdktCK2J5a2dOQ2s2QT09`; https://www.drthawip.com/book/export/html/3329 ; สุขาภิบาล act 2542: Krisdika `ZWVVVUNZYk9oejM3R0RDWHZyREs3Zz09`
- **good-gov**: Krisdika `c2dsS0E0ZUVxbnZscmN0MFh5VWdZQT09`; 2546 original: https://infocenter.oic.go.th/FILEWEB/CABINFOCENTER18/DRAWER063/GENERAL/DATA0000/00000497.PDF ; 2562 amendment, unofficial English: https://lawdrafter.blogspot.com/2019/05/translation-of-royal-decree-on-good.html
- **admin-procedure**: Krisdika `Mm80K3JmNTNWaldlc1Bya3BlZlZJdz09`; https://www.drthawip.com/book/export/html/3310 ; Thai Wikisource pages for the act, ฉบับที่ 2 and ฉบับที่ 3
- **tort**: Krisdika `YkdJaEdEajZYZjFYeXlXa094KzY1UT09`; https://legardy.com/thai-law/state-officials-tort-liability/state-officials-tort-liability-act-1996
- **criminal**: Krisdika `K2dTMURyaDllOXJVWVZqZGJLK09pdz09`; https://drthawip.com/book/export/html/500 ; legardy section pages; Thai Wikisource ฉบับที่ 22 (2558) and ฉบับที่ 26 (2560)
- **ethics act**: Krisdika `cm9RMUlxOVg5RU12NFZvTnBLbXRuZz09`; gazette copy https://aidfunds.org/ita/o16.pdf
- **ethics code 2564**: gazette PDF copies hosted by the DSI and the Meteorological Department (URLs in the JSON)

## What older prep books get wrong

1. **good-gov ม.16**: แผนปฏิบัติราชการ is a 5-year plan, not 4. The first one was a 3-year transitional plan for ปีงบประมาณ 2563-2565.
2. **good-gov ม.13-15**: แผนการบริหารราชการแผ่นดิน and แผนนิติบัญญัติ are repealed.
3. **good-gov ม.29 วรรคสอง, ม.33, ม.34**: added or rewritten in 2562 (central digital platform, mission review, ban on re-creating dissolved agencies).
4. **admin-procedure ม.55-63**: repealed and replaced by ม.63/1-63/25.
5. **admin-procedure daily fine**: now "ค่าปรับบังคับการ" up to 50,000 บาท/วัน (ม.63/21). It was "ค่าปรับทางปกครอง" up to 20,000 (old ม.58).
6. **admin-procedure ม.27 and ม.39/1**: the 7-day missing-document notice and the 30-day order deadline date from 2557.
7. **admin-procedure ม.44**: the stay exception now refers to ม.63/2, not ม.56.
8. **criminal ม.147-166**: penalty rates were replaced in 2560. "เจ้าพนักงาน" has been defined in ม.1(16) since 2558.
9. **admin-org ม.38-40**: delegation was rewritten in 2550. The old list of who delegates to whom is gone.
10. **admin-org ม.70**: still names สุขาภิบาล, but a 2542 act turned every one into a เทศบาลตำบล. Avoid "how many types" questions here.
11. **ethics**: the civil service code is the 2564 one, not 2552.

## Doubts and limits

- **Exam scope was not checked here.** This work followed the law list it was given. See `01-official-exam-facts.md` for the topics in the official notice and how the acts map to them.
- **Second sources are mostly unofficial copies.** The primary text is official. For ฉบับที่ 2 of the good-gov decree, the second source is an unofficial English translation.
- **The ethics code was not found on Krisdika.** It rests on two hosted copies of the same gazette PDF, so they are not independent. One web search found no newer code; that is not exhaustive.
- **Draft amendment to admin-procedure.** The Cabinet approved a draft in December 2025 (https://www5.jetro.go.jp/newsletter/bangkok/2025/2Dec2025_CabinetApproval.pdf). It would change several sections, including ม.4, 5, 7, 27 and 30. Krisdika does not show it as enacted, and we did not find its stage in parliament. Recheck before each exam round.
- **Possible new admin-org act.** News from February 2568 says สำนักงาน ก.พ.ร. was drafting one. Not enacted on Krisdika.
- **Law awaiting force, outside the listed scope.** A 2569 act replaces พ.ร.บ.การอำนวยความสะดวกในการพิจารณาอนุญาตของทางราชการ พ.ศ. 2558 (Krisdika `R0tzSWRjdkpQVkxuVVE4WnBRZXBQQT09`, gazette 8 ก.ค. 2569). Most of it takes effect after 180 days, which news reports put at 4 ม.ค. 2570. It affects wpt ม.26 for some foreign-language forms. Any question on the 2558 act needs review.
- **Outdated names inside current law.** good-gov ม.40 still names กระทรวงเทคโนโลยีสารสนเทศและการสื่อสาร. We did not confirm the transfer provision, so there is no fact on it. ม.22 uses the old name of สศช.
- **tort ม.11** still says ร้องทุกข์ต่อคณะกรรมการวินิจฉัยร้องทุกข์. By ม.14 this is now the right to sue in ศาลปกครอง. Word questions accordingly.
- **Old criminal fine amounts** from before 2560 were not confirmed, so none are quoted.
