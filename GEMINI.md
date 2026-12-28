# IUS GANO Tracker — Project Context

## Tech Stack
- Pure static HTML5 + CSS3 + Vanilla ES6+ JavaScript (zero build step, zero runtime deps).
- Fonts: `Plus Jakarta Sans` & `JetBrains Mono` via Google Fonts.
- Hosting: GitHub Pages (`main` branch root `/`).

## File Structure
- `index.html`: App shell, hero metrics, overview strip, course container, scale/add-course modals.
- `styles.css`: Dark glassmorphism design system, responsive grid, accessible focus states.
- `app.js`: Calculation engine (IUS 4.00 & B&H 5–10), target simulator, `localStorage` persistence (`ius-gano-tracker:v1`), JSON import/export.
- `data/courses.json`: Canonical source for `gradingScale` and 7 courses (33 ECTS total).

## Domain Rules
- Grading scale rounds weighted course score to nearest integer before mapping to IUS/B&H row.
- Pass threshold in IUS: `>= 55` (`C`, coeff `2.0`).
- Calculation modes: `projected` (normalize by entered weight) and `guaranteed` (unentered = 0).
- All 7 courses sum to 100% component weight each.
