# Desktop-only phase (mobile frozen)

**Status:** Mobile layouts for the Boarding Readiness Survey are signed off. Further UI work targets **desktop** unless mobile is explicitly reopened.

## Pages

| Page | Mobile frozen in |
|------|------------------|
| Questionnaire | `index.html` — `@media (max-width: 900px)`, `420px`, `430px` |
| Report | `report.html` inline styles — `960px`, `600px`, `360px`; modal sheet rules below `640px` |
| Thank-you | `thank-you.html` — `max-width: 430px` |

## Report CSS split

| Concern | Desktop (editable) | Mobile (frozen) |
|---------|-------------------|-----------------|
| Core report | Default rules in `report.html` `<style>` | `max-width: 960/600/360` blocks |
| Academics / SIP | `report-academics.css` — `min-width: 431/768/1024/1100` | `max-width: 767px` |
| Contact + footer | `report-contact.css` — `min-width: 768px` | `max-width: 767px` |
| Shared LP chrome | `../css/contact-section.css`, `site-chrome.css` — prefer **no** survey-specific mobile overrides |

## Desktop breakpoints to use

- **961px+** — report multi-column grids (hero, fee, board, gallery 4-col).
- **768px+** — academics SIP layout, contact desktop block.
- **1024px+** — pathway four-across grid.

## Recent desktop-relevant state (baseline)

- Section order: Academics (+ SIP) → Life at TACS gallery → Boarding → See it for yourself → Testimonials → contact/footer.
- Gallery: click opens shared `gallery-lightbox` (`report-gallery-lightbox.js` + `home-gallery.css`).

## Agent rule

`.cursor/rules/boarding-survey-desktop-only.mdc` applies when editing files under `best-boarding-school-survey/`.