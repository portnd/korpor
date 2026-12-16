# How Korpor looks

The founder's order, 16 December 2026: "ปรับรูปแบบ theme ให้ดูสดใส น่าเรียนมีชีวิตชีวา อ่านสบายตา ขอให้ออกแบบเว็บให้สวยงามระดับมาสเตอร์พีช"

**The idea: a morning walk to the exam.** Pale sky, green hills, pencils for trees, and a path of answer bubbles up to a flag. The bubbles fill in as the learner gets further, so the picture always says something true.

- **Colour has jobs.** Marigold is the one thing to press next. Each subject owns a colour: blue for analytical, orange for English, violet for civics. `data-subject` on any box sets it for everything inside. Green means right and red means wrong, always with a sign and a word.
- **Tokens** live in `src/app/globals.css`. `print` is for words and lines, `pop` for shapes, `tint` for surfaces. `tests/theme.test.ts` fails if any word falls under 4.5:1 on any surface, light or dark.
- **Type.** Mitr for headings and buttons only. IBM Plex Sans Thai for the interface. IBM Plex Sans Thai Looped for anything read at length, at 1.1rem with 1.9 line height. Digits in headings come from Plex, because Mitr strikes its zero through.
- **Light by default**, for everyone. Settings offer light, dark, or the device's own. The choice is a cookie on that device.
- **Drawings** are inline SVG in `src/ui/Scene.tsx`, so no outside file is loaded. They are decoration and hidden from screen readers. They keep off screens where the learner reads or answers.
- **Movement** is small, and none of it runs for people who ask their device for less motion.
