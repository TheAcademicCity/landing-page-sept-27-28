# CTA standardization, section order, mobile — delivery

**Local only.** No commit, deploy, GTM, or Deluge changes.

## Files changed

| File | Changes |
|------|---------|
| `best-boarding-school-survey/report.html` | CTA mapping; WhatsApp `Whatsapp Outbound` for all WA links; gallery → **See it for yourself** order; mobile CSS (CTAs, gallery, modal, overflow) |
| `best-boarding-school-survey/index.html` | Mobile tap targets, typography (`≤430px`) |
| `best-boarding-school-survey/thank-you.html` | Mobile card/CTA width tweaks |

**Unchanged:** `js/enquiry-modal.js`, `css/enquiry-modal.css` (global), other LPs, scoring, CRM, `computeResult()`.

## CTA behaviour (by label)

| Label | Action | Modal title |
|-------|--------|---------------|
| Book a campus visit | Enquiry modal | Book a Campus Visit |
| Book a family visit | Enquiry modal | Plan a Family Visit |
| Ask us a question | Enquiry modal | Ask Our Admissions Team |
| Get the instalment plan | Enquiry modal | Request the Instalment Plan |
| Request a call | Enquiry modal | Request a Callback |
| Message us on WhatsApp | `wa.me/919364898405` + context prefill | — |
| WhatsApp us (header) | Fixed admissions prefill URL | — |
| See it for yourself **Book a campus visit** | Enquiry modal (campus copy) | Book a Campus Visit |

Subtitles match the task spec (`ENQUIRY_CTA_COPY` in `report.html`).

`R.st` labels unchanged; only click behaviour standardized.

## WhatsApp tracking

- Header: `https://wa.me/919364898405?text=I%20want%20to%20know%20more%20about%20admissions%20at%20The%20Academic%20City%20School%21`
- Conditional: `.survey-wa-cta` + `#waTop` → one `Whatsapp Outbound` per click (`data-gtmWaBound`), payload: `link_url`, `whatsapp_placement`, `page_location`, `page_path`.

## Section order

1. Content through boarding-life narrative (before gallery)  
2. **Boarding life in pictures** (`#gal-h`)  
3. **See it for yourself** (`#final-h`) — then academics, voices, steps  

## Mobile (summary)

- **index:** 48px+ options, 16px CTA text, tighter padding ≤430px, `overflow-x: hidden`  
- **report:** Stacked full-width hero/final CTAs; single-column gallery ≤600px; `body.report-page` modal sheet (94dvh), 16px inputs, 1-col form grid on phone  
- **thank-you:** Full-width CTAs ≤430px  

Base64 gallery images unchanged (no lazy-load refactor).

## Tests

`cd server && npm test` → **41 passing**

Viewport checks (320–430px): **code-level CSS only** — confirm in browser.

## GTM / live (unverified)

- FormFills still only on successful enquiry submit + gated thank-you  
- Survey report load must stay excluded from URL-only FormFills  
- GTM Preview: click each `R.st` CTA type + header WA  

## Regression risks

- Scoped styles use `body.report-page` — other pages unaffected  
- All enquiry CTAs share one form — intent not sent as separate CRM field (unchanged pattern)  