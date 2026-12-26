# Design QA — ONE MORE Timetable

## Source visual truth
- Selected direction: warm editorial timetable, derived from the supplied weekly timetable and the existing one-day GitHub Pages interaction model.
- Source attachment: provided weekly timetable image; selected desktop concept reference: `call_trh6qxaz.png` from the approved visual direction.
- Existing product reference: `https://oliveryin.github.io/onemore-timetable/` and `plan-1221.html`.

## Implementation
- Desktop preview: `http://127.0.0.1:4173/index.html`, tested at the in-app browser desktop viewport.
- Mobile preview: same local page at 390 × 844 CSS px.
- Plan preview: `http://127.0.0.1:4173/plan-1221.html`.
- Rendered evidence: desktop timetable screenshot, filtered-state screenshot, course drawer screenshot, mobile timetable screenshot, mobile filter-sheet screenshot, mobile drawer screenshot, and plan-page screenshot captured during the browser verification pass.

## Interaction checks
- Seven date controls select the correct single day and update the URL hash.
- Default course order is chronological; “类型分组” reorganizes the same courses by category, while preserving chronological order inside each category.
- “今日训练” lists distinct plan URLs separately and omits course start/end times from the cards.
- Plan buttons open the full training plan body inside the course drawer; no navigation is required. Tuesday correctly shows both the standard and Olympic plans independently.
- Coach and course-type selects combine correctly; the 27 Sunday result correctly becomes an empty state for the 阿龙 + 力量 combination.
- Clear/reset filter controls restore all 134 classes.
- Course rows open a detail drawer; Escape and close controls dismiss it.
- A course with `planUrl` exposes the plan link; `plan-1221.html` opens and returns to the timetable.
- Mobile filter trigger opens the bottom sheet; close control and viewport resizing preserve usable layout.
- Mobile layout was rechecked in dark mode at 390 × 844 CSS px; document width equals viewport width with no horizontal overflow.
- Final browser pass confirms the default page shows Monday with all 22 courses, and `document.documentElement.scrollWidth === innerWidth` at 390px.
- Mobile horizontal overflow was found at 604px, root-caused to an unconstrained horizontal day track, fixed, and rechecked at 390px with document width exactly 390px.
- CSS hover/focus-visible and reduced-motion handling are present.
- No console errors or missing local assets were observed during the final verification.
- Final HTML structure, local link resolution, JavaScript syntax, data count and plan-target existence checks all pass.

## Data checks
- 7 days: `[22, 20, 22, 20, 20, 19, 11]` classes, total 134.
- 15 coaches, 9 course categories, 10 plan links; all plan targets exist.
- All class start/end values use valid `HH:MM` strings.

## QA result
- Fonts/typography: Songti display hierarchy and PingFang body text render consistently; plan titles and timetable labels are legible at desktop and mobile sizes.
- Spacing/layout: warm editorial rail + agenda + filter column holds at desktop; mobile date rail scrolls horizontally without widening the document.
- Colors/tokens: black, white and red tokens switch automatically between the light and dark system appearances; timetable and plan pages share the same token model.
- Typography: Apple system font stack is used throughout, with heavier weights and larger desktop labels.
- Image/asset fidelity: no custom decorative image assets are required by the selected direction; the existing text wordmark is preserved.
- Copy/content: dates, course taxonomy, coach names, plan links and plan body content are preserved from the current site.
- Final result: passed
