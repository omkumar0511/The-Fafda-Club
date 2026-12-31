# PROJECT

The Fafda Club: a website for a Gujarati farsan business selling the complete fafda plate. Visitors learn about the dish, see the menu and pre-order for pickup. The owner manages the menu and orders.

## THE DISH (use these facts, do not invent others)
- Fafda: long, crisp, hand-stretched strips of besan dough with ajwain and black pepper, deep fried. Papad khar is a traditional ingredient.
- Jalebi: fried batter spirals in warm sugar syrup, often with saffron. The classic sweet partner.
- Kadhi chutney: thin, tangy-sweet dip of besan and curd.
- Papaya sambharo: grated raw papaya with green chillies and a mustard seed tempering, lightly cooked or raw.
- Fried marcha: salted fried green chillies.
- Culture: a favourite Gujarati breakfast, especially on Sundays. On Dussehra morning many families eat fafda and jalebi, and farsan shops have long queues.
- Masala chai is a common drink alongside.

## STACK
MongoDB + Mongoose, Express, React (Vite, React Router, JavaScript, no TypeScript), Node. Folders: `/client` and `/server`. Secrets in `.env`, with a `.env.example`.

## REFERENCE CODE (important)
`/reference` holds a finished animated landing section. Reuse it. Do not redraw the SVG, rewrite the animations or replace them with an animation library. Keep class names (`fc-*`), keyframes, timing, keyboard support and reduced-motion rules. The dish ids `fafda`, `jalebi`, `kadhi`, `sambharo`, `marcha` connect the SVG to the data and must not change.

## DESIGN DIRECTION
The look comes from the plate and a morning farsan counter.
- Colours (CSS variables): cream `#fff5e1` (page), ink `#3a2207` (text), fried rust `#b4470b` (headings, buttons), besan `#e9a81c`, jalebi `#f26b1d`, papaya green `#5f9e3a`, chilli `#2f7d32`, steel `#c9ced3` (plates, dividers).
- Besan and jalebi colours are for shapes and accents, never small text on light backgrounds.
- Type: Georgia serif for headings, system sans for body, as in the reference.
- The animated platter is the one showpiece. Keep other pages calm: motion only responds to user actions.
- Menu rows are styled like a shop's rate board, not a generic card grid. Each dish keeps its own colour everywhere.
- Mobile first, works at 360px, visible focus, WCAG AA text contrast.

## RULES
- Never invent prices, address, phone, hours, reviews or awards. Use clearly marked placeholders.
- Build only the current phase, then stop and report what to test.
