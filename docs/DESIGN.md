# How Korpor looks

The founder's order, 16 December 2026: "ปรับรูปแบบ theme ให้ดูสดใส น่าเรียนมีชีวิตชีวา อ่านสบายตา ขอให้ออกแบบเว็บให้สวยงามระดับมาสเตอร์พีช"

**The idea: a morning walk to the exam.** Pale sky, green hills, pencils for trees, and a path of answer bubbles up to a flag. The bubbles fill in as the learner gets further, so the picture always says something true.

- **Colour has jobs.** Marigold is the one thing to press next. Each subject owns a colour: blue for analytical, orange for English, violet for civics. `data-subject` on any box sets it for everything inside. Green means right and red means wrong, always with a sign and a word.
- **Tokens** live in `src/app/globals.css`. `print` is for words and lines, `pop` for shapes, `tint` for surfaces. `tests/theme.test.ts` fails if any word falls under 4.5:1 on any surface, light or dark.
- **Type.** Mitr for headings and buttons only. IBM Plex Sans Thai for the interface. IBM Plex Sans Thai Looped for anything read at length, at 1.1rem with 1.9 line height. Digits in headings come from Plex, because Mitr strikes its zero through.
- **Light by default**, for everyone. Settings offer light, dark, or the device's own. The choice is a cookie on that device.
- **Drawings** are inline SVG in `src/ui/Scene.tsx`, so no outside file is loaded. They are decoration and hidden from screen readers. They keep off screens where the learner reads or answers. The one exception is the figure of a geometry question (`src/ui/Shape.tsx`): it is content, has a spoken description, keeps its letters at 15 pixels on a 360 pixel phone, and uses `--tint` and `--pop` for surfaces and `--ink` for lines and labels.
- **Movement** is small, and none of it runs for people who ask their device for less motion.

## Moving around

The founder's order, 16 December 2026: "ออกแบบ flow การใช้งานให้เป็นมิตรกับผู้ใช้ด้วย ไม่ใช่จะให้กดออกไปหน้าแรกสุดตลอด"

- **Back is one step back.** It sits at the left end of the bottom bar on every lesson and question screen. From the first screen it leads out.
- **Out leads to where the learner came from**: today's plan, the list of lessons, a topic or a unit. The address carries it as `?from=`, and only our own pages are accepted.
- **Every set ends with one next step**, and the button says what it opens. Someone on today's plan gets the plan's next step. Someone exploring a topic gets the next unit of it. The rules are in `src/ui/ways.ts`.
- **Nothing is lost by leaving.** A unit opens on the page it was left on. A half-done unit or test is offered again on the home page, the lesson list and its topic.
- **A unit has a contents list** behind its page number, so any screen is two taps away.
- A sent answer can be looked at again but not changed, because the key has been shown.
