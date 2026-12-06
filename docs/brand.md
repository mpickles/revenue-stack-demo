# Roadwren brand guide


Know where every van is.

Roadwren is a made-up company that sells dispatch and tracking software to service fleets of 20 to 2,000 vehicles: plumbers, HVAC, electricians, delivery. This is the one place that says how Roadwren looks and sounds. The site and every email are built from it. If something on a page is not covered here, it gets added here first, then built.

Version 1. The site and every email are checked against this page. The email rules are enforced by `crm/hubspot/email_templates/test_email_templates.py`.

## Site, version 2 (Dec 2026)

The website moved to a new look. The emails stay on version 1 (everything below this section), so their template and tests do not change. What ties the two together is the petrol teal: it is still the one colour that means Roadwren, on the site's buttons and links and on the email button.

- **Material:** the Furrow theme from Hallmark (together-ai/hallmark, MIT): warm manila paper, near-black ink drawn as rules, notebook cards on an 8px grid with a 1px ink ring and one lifted shadow, moulded 6px keys.
- **The signal:** petrol teal `#0e4f52` (light teal `#7fd0cc` in dark) for the main button, the selected tab, the route and links. Tangerine is a fill with ink on it and only marks what needs a look (an idling van, a service due). Never tangerine as type.
- **Type:** Red Hat Display 600 for headlines, tight; Red Hat Text 400 and 500 for reading and labels; Red Hat Mono for what a dispatcher would copy onto a form: van numbers, times, miles. Self-hosted, SIL Open Font License.
- **The hero:** the service area drawn as a street map on paper, generated in the browser (city blocks and buildings, main roads with names, side streets, a park, a river with bridges, the depot), never a map tile or a satellite photo. Vans move along their routes and one dispatch entry is open as a notebook card.
- **Rules:** a 1px ink rule over a list, hairlines between rows, a 2px ink rule over a total. Cards and the open entry are the only things that lift.
- **Voice:** unchanged. Short, exact, a number in it.

The rest of this guide still holds for the site where it does not conflict with the list above (voice, words, contrast, spacing steps, photos when there are licensed ones).

## The idea in four lines

1. Warm paper, near-black ink, one petrol teal. No second accent colour.
2. Large, light headlines in Hanken Grotesk. Weight does the quiet work, size does the loud work.
3. Real photos of vans and people working. No drawn illustration, no 3D shapes, no gradients.
4. Words a dispatcher would say, with a number in them.

## Why these choices

Each choice is marked **Measured** (read from the live home pages of 17 fleet and field-service software sites, using the browser's computed styles), **Standard** (a published standard or study) or **Our choice** (a judgment call, not evidence). No company is named here, because nothing from a real company goes into this repo.

| Choice | Basis |
|---|---|
| Warm off-white page instead of white | Measured. 3 of the 17 sites use a warm off-white page. |
| Teal, not green or orange | Measured, then our choice. Dark green is used by 3 of the 17 and warm orange or amber by 3 more. None leads with a mid teal. The exact hex is our choice. Nothing shows teal performs better. It is free space in this category, and that is the whole argument. |
| A grotesk that is not the default, at light weight | Measured. 16 of 17 sites avoid the most common free UI font for headlines, and two of the strongest set headlines at weight 400 to 500, not bold. The typeface is our choice. |
| Corners of 0, 4 and 8px | Measured. Of the 14 sites where the button was captured, 11 use 0 to 8px. |
| Photo first screen with at most one small product crop | Measured on the three sites screenshotted. |
| Text contrast 4.5:1, large text and control edges 3:1 | Standard: WCAG 2.2 AA. |
| 8-point spacing with a 4-point fine step, body lines of 50 to 75 characters | Standard. See Sources. |
| No serif italics, ticker bars, tracked-out capital labels or rust on cream | Our choice. These are the marks of machine-made design. |

## Tokens

| Colour | Light | Dark | Use |
|---|---|---|---|
| `paper` | `#f4f1ea` | `#121413` | Page background on the site and the outer background of every email. Never pure white for a full page. |
| `surface` | `#ffffff` | `#1c1f1e` | Cards, the email body card, form fields. Sits on paper. |
| `ink` | `#191816` | `#f1eee7` | All headlines and body text. Also the main site button fill. 15.7:1 on paper, 17.7:1 on surface. |
| `muted` | `#55524b` | `#aaa69c` | Secondary text, captions, footers. 6.9:1 on paper, 7.8:1 on surface. Never below 14px. |
| `line` | `#d9d4c8` | `#3a3e3c` | Hairline rules between rows and around cards, 1px. Decoration only, never the only edge of a control. |
| `brand` | `#0e4f52` | `#7fd0cc` | Petrol teal. The one accent: links, the email button, list numbers, the flat field behind a hero photo. 8.2:1 on paper. Use it in at most one large block per screen. |
| `on-brand` | `#ffffff` | `#0b2a2b` | Text and icons on a brand fill. 9.3:1 light, 8.6:1 dark. |
| `tint` | `#e4ecea` | `#1d3233` | Quiet highlight behind one note or one figure per page. Not for whole sections. |
| `alert` | `#b42318` | `#b42318` | Inside a graphic only, to mark a problem (a late van, a money leak). Never for text or buttons. |

| Type style | Size / line | Weight |
|---|---|---|
| `display` | 62px / 64px | 300 |
| `h1` | 44px / 48px | 300 |
| `h2` | 30px / 36px | 400 |
| `h3` | 20px / 28px | 600 |
| `lead` | 19px / 28px | 400 |
| `body` | 16px / 24px | 400 |
| `small` | 14px / 20px | 400 |
| `button` | 15px / 20px | 600 |
| `email-h1` | 26px / 32px | 400 |
| `email-body` | 16px / 24px | 400 |
| `email-small` | 14px / 20px | 400 |
| `email-footer` | 12px / 18px | 400 |
| `label` | 12px / 18px | 500 |
| `figure` | 13px / 20px | 500 |

Spacing steps: 4px, 8px, 16px, 24px, 32px, 48px, 64px, 96px. Corners: 0px, 4px, 8px.

## Colour rules

Eight tokens, light and dark. Text pairs are checked against WCAG 2.2 AA (4.5:1 for text, 3:1 for large text and control edges).

| Pair | Light | Dark |
|---|---|---|
| ink on paper | 15.7:1 | 16.0:1 |
| ink on surface | 17.7:1 | 14.3:1 |
| muted on paper | 6.9:1 | 7.6:1 |
| muted on surface | 7.8:1 | 6.8:1 |
| brand on paper | 8.2:1 | 10.4:1 |
| on-brand on brand | 9.3:1 | 8.6:1 |
| muted on tint | 6.5:1 | 5.6:1 |

Rules:
- `brand` appears in one large block per screen at most (the field behind the hero photo, or one band). Everywhere else it is small: a link, a number, a button.
- The main site button is `ink` on `paper`. The email button is `brand`, because an email has no other colour in it.
- `line` is decoration. A form field also needs a visible label and a 3:1 edge or fill.
- In dark, `brand` becomes a light teal and the text on it becomes dark. Never keep the dark teal as a link colour on a dark background.

## Type

One family for words, one for data.

- **Hanken Grotesk** (Google Fonts, free): everything people read. Weights 300, 400, 600 only.
- **IBM Plex Mono**: figures and short data labels only (a van number, a time, "1 of 4"). Never a sentence.

Rules:
- Headlines `display` and `h1` are weight 300. Never bold a headline to make it louder. Make it bigger or shorter.
- Sentence case everywhere. No all-capital headlines. Labels are sentence case with normal letter spacing.
- No italics for emphasis. Use weight 600 on two or three words.
- Body text never drops below 16px on the site or in email. `small` is for captions and footers.
- In email, Hanken Grotesk loads in Apple Mail and falls back to Helvetica or Arial in Gmail and Outlook. The layout must look right in the fallback. Check both.

## Space and shape

- Spacing uses the eight steps in the tokens: 4, 8, 16, 24, 32, 48, 64, 96. No other values.
- Corners: photos and bands are square. Buttons, inputs and the product chip are 4px. Cards are 8px. The author mark is the only circle.
- Borders, not shadows. The one shadow allowed is under the product chip that sits on a photo.
- One column of text is never wider than 75 characters.

## Photos

- Real working scenes: a van with its doors open, hands on a unit, a yard at 6am. Daylight, natural colour, no filters.
- No posed smiling at camera, no handshakes, no headsets, no drawn people.
- No readable real company names, logos or number plates. Roadwren is made up and so is every customer.
- Every photo has alt text that says what is in it.
- Email is the exception: it uses flat diagrams and product crops in token colours, not photos, so nothing depends on stock pictures. The site still leads with photos.
- Until licensed photos are added, the site's first screen shows the product map set into the teal field instead of a photo.
- Product is shown as one small crop laid on the photo (a chip with a van number and a time), not a full dashboard screenshot.


## Voice and copy

Roadwren talks like a good dispatcher: short, exact, a little dry. The reader runs vans for a living and is reading on a phone between jobs.

### Five rules

1. **Say the thing.** "Know where every van is." Not "Unlock real-time fleet visibility."
2. **Put a number in it.** "Ten vans idling 30 minutes a day is 25 hours of fuel a week." A claim without a number gets cut or gets a number.
3. **Short sentences, common words.** Most sentences under 15 words. One idea each.
4. **Be straight about what happens next.** "Our sales team starts at 20 vans, so nobody will call you." Tell people when the answer is no.
5. **One job per page or email.** One headline, one main button.

### Words

| Use | Not |
|---|---|
| van, truck, tech, job, dispatch, the board | asset, resource, unit, workflow |
| see, check, fix, book | leverage, unlock, empower, streamline, optimize |
| 20 vans, 5 minutes, Friday | scale, seamless, robust, solution, platform |
| you, your shop | users, customers, organizations |

### Patterns

- **Headline:** 3 to 8 words, ends with a full stop when it is a full sentence. No question headlines on the site.
- **Button:** a verb and what you get. "Book a 20-minute demo", "See the Friday report". Never "Learn more", "Get started" or "Submit".
- **Subject line:** under 40 characters, plain, could have been typed by a person. "The whiteboard broke at 20 vans".
- **Preview text:** finishes the subject line's thought. Never repeats it.
- **Numbers:** numerals for everything ("5 minutes", "20 vans"). Ranges with "to" ("20 to 49").
- **Punctuation:** no em dashes. No exclamation marks. No emoji.
- **Made-up stories** carry one plain line saying so: "This story is an illustration. Northfield Plumbing is made up, and Roadwren is a demo company."

### Before and after

| Before | After |
|---|---|
| Streamline your fleet operations with our all-in-one platform. | Dispatch and tracking for service fleets of 20 to 2,000 vehicles. |
| Learn how leading fleets optimize routes. | Two jobs on one street, hours apart. Here is the fix. |
| We'd love to connect! | How many vans do you run now? |

Basis: the five rules are our choice.

## Email

One template for the four designed nurture emails, one plain template for the day 90 question.

### Layout

| Part | Spec |
|---|---|
| Width | 600px card, centred, on `paper`. Fluid below 620px. |
| Header | `paper` band, 32px side padding. Wordmark "roadwren" in sans 600 at the left. "Fleet notes 1 of 4" in mono `label`, `muted`, at the right, sentence case. |
| Graphic | Optional, one per email, 536px wide inside the card, square corners. A flat diagram or a product crop drawn only in token colours plus one alert red (#b42318) for a problem. Labels inside it are sentence case. Hosted on the Roadwren site. Alt text always. |
| Body | `surface` card, 32px side padding. `email-h1`, then `email-body` paragraphs with 16px gaps. |
| List rows | A mono number in `brand`, a 600 title, one `muted` line. A 1px `line` rule above each row. No tinted boxes around rows. |
| Note | At most one per email, on `tint`, no left border. |
| Button | One. `brand` fill, `on-brand` text, 4px corners, at least 44px tall. Built to render in Outlook (VML). |
| Signature | Round mark with initials, name in 600, role in `muted`. A named person, never "The team". |
| Footer | `email-footer` in `muted`: company address, Manage preferences, Unsubscribe. |

### Rules

- 70 to 130 words in the body. One main button. Text links may repeat the button's target.
- Personal details are used only where they change the sentence: a first-name greeting on every email, and the company name in the day 90 question. Every one has a fallback ("there", "your shop"), so an empty field never prints a blank. Fleet size is not shown back to the reader, because everyone in this sequence is in the same band.
- Words stay as live text. No words baked into an image.
- Dark mode is supported: every colour in the template has a dark value from the tokens, and links switch to the light teal.
- Every link carries the UTM set: `utm_source=hubspot`, `utm_medium=email`, `utm_campaign=nurture_below_threshold`, `utm_content=e{n}_{cta}`. HubSpot replaces the source and content tags on workflow emails. What arrives is in `docs/hubspot-nurture.md`, "Tracking, as observed".
- The day 90 email is plain: no header band, no photo, no button, three text links. It should read like a note from a person.
- Success is judged on clicks, replies, form submits and unsubscribes. Never on opens.

### Checks before an email is called done

1. Renders with the web font (Apple Mail) and with the fallback (Gmail, Outlook).
2. Light and dark both readable. Links pass 4.5:1 in both.
3. Images off: the email still makes sense from the alt text.
4. Phone width: nothing wider than the screen, button easy to tap.
5. Unsubscribe and address present.

Basis: the 600px width, system-font fallback, named author and inline graphics match real B2B nurture emails measured for the audit. Dark mode, the word count and the single button are our choice.

## Site layout

### Site, first screen

Two halves on a desktop, stacked on a phone.

- **Left, on `paper`:** `display` headline (two lines at most), one `lead` sentence of 30 characters a line or so, the `ink` button, one underlined text link.
- **Right:** a flat `brand` field with one photo set into it, inset 32px from the top and left and running off the right and bottom edges. One product chip on the photo.
- **Under both:** three figures in a row, split by `line` rules. Each is a number in `h2` and one `small` line.
- Navigation: wordmark left, four links, one small `ink` button. No announcement bar, no ticker.

### Section order on the home page

1. First screen (above).
2. What it does: three plain jobs the product does, each with a photo or a product crop.
3. Who it is for and who it is not (20 vans and up).
4. Pricing, visible, with a link to the full page.
5. One customer story, labelled as an illustration.
6. Demo form.
7. Footer with company and contact details.

Basis: B2B buyers want products and services on the home page first, then company and contact details, and pricing is the item they most often want and most often cannot find.

### Grid

- Page max width 1200px, 32px side padding (16px on a phone).
- 12 columns, 24px gutters.
- Section padding `space-8` on a desktop, `space-7` on a phone.

Basis: the grid numbers are our choice.

## Sources

| Rule | Source |
|---|---|
| Text contrast 4.5:1, large text and control edges 3:1 | W3C, WCAG 2.2: https://www.w3.org/TR/WCAG22/ |
| Body line length 50 to 75 characters, hard cap 80 | Baymard Institute: https://baymard.com/blog/line-length-readability |
| Spacing on multiples of 8 with a 4 fine step | IBM Carbon Design System: https://carbondesignsystem.com/elements/spacing/overview/ |
| Home page shows products and services first, then company and contact details; pricing is the top "must have" and is most often missing | KoMarketing and Huff, B2B Web Usability Report 2015: http://www.huffindustrialmarketing.com/2015-Report.pdf |
| Informative photos get studied, generic stock gets ignored | Nielsen Norman Group: https://www.nngroup.com/articles/photos-as-web-content/ |

The "Measured" lines come from a private audit of 17 live sites. Those companies are not named here.
