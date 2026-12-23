# Payment template contract

This document defines the file contract for a **Payment Template** — the bundle partners author and deliver for publication in VTEX Smart Checkout.

Copy the [`reference/`](./reference/) folder as a starting point. It is a complete, valid example you can validate locally before submission.

## Bundle layout

A template is a flat folder of files. Use the exact names below.

| File / field | Required | Description |
| --- | --- | --- |
| `index.html` | Yes | Markup fragment shown inside the checkout iframe. Translatable text uses `data-i18n="<key>"`. No author `<script>` tags. No external URLs. |
| `style.css` | Yes | Styles for the template. Reference bundle assets only, e.g. `url(./asset-logo.png)` or `url(asset-logo.png)`. |
| `asset-*` | No | Raster images (PNG, JPEG, or WebP) referenced from HTML or CSS. Name every file `asset-<label>.<ext>`. |
| `i18n-{locale}.json` | Yes (≥1) | Nested JSON map of translation keys per locale. File name must use a full language–region tag (`xx-XX`), e.g. `i18n-pt-BR.json`, `i18n-en-US.json`. Language-only tags such as `i18n-pt.json` are rejected. |
| `defaultLocale` | Yes | Upload field (not a file) naming the fallback locale. Must match one of your `i18n-{locale}.json` files. When the shopper locale has no exact match, checkout resolves to this locale. |
| `icon` | No | Method icon shown in the payment list. PNG, JPEG, or WebP only. Max **50 KB**. Fits a **160×160 px** box; smallest side ≥ **60 px**. Stored separately from the versioned bundle. |
| `displayName-{locale}` | No | Plain-text label for the payment method in the list, one field per locale (e.g. `displayName-pt-BR`). Rendered as text, never HTML. Max **90** Unicode code points. No control or bidi override characters. |

In production upload, `displayName-{locale}` fields are flat, one per locale. In the local `preview.config.json` (development only, see "Local preview" below), the same data is represented as a single nested `displayName` object with one key per locale.

## Internationalization

### Locale tags

Every locale identifier — file names, `defaultLocale`, and `displayName` keys — must match:

```
^[a-z]{2}-[A-Z]{2}$
```

Examples: `pt-BR`, `en-US`, `es-AR`. Tags like `pt` or `zh-Hant-TW` are not accepted.

When a shopper's language matches more than one candidate locale and none of them is `defaultLocale`, the candidate whose tag sorts first alphabetically wins the tie-break.

### Translation keys

1. Add `data-i18n="<key>"` on elements whose text should translate (e.g. `data-i18n="pay.title"`).
2. Define the same keys in **every** `i18n-{locale}.json` file.
3. Keys are nested in JSON (`{ "pay": { "title": "…" } }`).
4. A key name cannot be empty or contain a `.`, and every value is either text or another object: arrays, numbers, booleans and `null` are rejected.

### `defaultLocale` fallback

Set `defaultLocale` to the locale you want when the shopper language does not match any file exactly.

Example with `defaultLocale = pt-BR` and files `i18n-pt-BR.json`, `i18n-en-US.json`:

| Shopper locale | Resolved template locale |
| --- | --- |
| `pt-BR` | `pt-BR` (exact match) |
| `en-US` | `en-US` (exact match) |
| `pt` (language only) | `pt-BR` (matches language; `defaultLocale` wins when several locales share the language) |
| `fr-FR` | `pt-BR` (fallback) |

The reference template documents this behavior in the `pay.fallbackNote` string.

## HTML constraints

Only a fixed set of HTML elements is allowed (headings, sections, lists, tables, `img`, inline SVG subset, etc.). Interactive form controls (`input`, `button`, `select`, …) are **not** allowed — templates are display-only inside a sandboxed iframe.

Close every element that is not void with its own end tag (`<div></div>`). `/>` closes an element only inside inline `<svg>`: `<div/>` leaves the `div` open and is rejected.

Attributes whose name starts with `data-payment-template-` are reserved for checkout and are rejected on any element.

Forbidden in all cases:

- `<script>`, `<iframe>`, `<object>`, `<embed>`
- Inline event handlers (`onclick`, `onload`, …)
- `javascript:` URLs
- External references (`https://…`, `//…`, `data:…`)

## CSS constraints

- Every class selector in `style.css` must appear on an element in `index.html`.
- Every `asset-*` file you submit must be referenced at least once in HTML or CSS.
- Do not define selectors for classes that are never used in the markup.

## Responsive layout

Use `@media`. Your template is self-contained: it gets no layout signal from checkout and needs none.

Because the template renders in a sandboxed iframe, a width query measures **that iframe** rather than the shopper's screen. This is the useful measurement — it is the box checkout granted you, and the only width your layout depends on. It updates as the box does, so the queries stay correct on resize and on rotation.

Pick thresholds by the width at which **your own content stops fitting**, not by copying checkout's breakpoints. Checkout splits on the shopper's viewport at 768 px; that number means nothing inside your iframe. For reference, the widths checkout currently grants a template are:

| Shopper viewport | Width your template receives |
| --- | --- |
| ≥ 980 px | 409 px |
| 768–979 px | 462 px |
| < 768 px | fills the column — about 306 px on a 390 px phone |

Note the middle row: a phone held sideways gives your template *more* room than a desktop does. Width is not a proxy for device, so do not treat it as one — lay out for the space, and both cases land somewhere sensible.

```css
/* Side by side while both columns fit, stacked once they do not. */
.pay__benefits {
  display: flex;
  gap: 12px;
}

@media (max-width: 379px) {
  .pay__benefits {
    display: block;
  }
}
```

Only the dimensional media features (`width`, `height`, `aspect-ratio`, `orientation`) are scoped to the iframe. Everything describing the device or the shopper's preferences reaches you unchanged, so `@media (pointer: coarse)`, `(prefers-reduced-motion)` and `(prefers-color-scheme)` all work as they would on a top-level page.

## Theming tokens

Your template renders in a sandboxed iframe with its own origin, so it inherits nothing from the store's page — not typography, not colors. Checkout closes part of that gap by declaring two CSS custom properties on the container that wraps your markup:

| Token | Carries | Derived in checkout from |
| --- | --- | --- |
| `--checkout-font-family` | A font stack, e.g. `Roboto, sans-serif` | The computed `font-family` of the payment step, which is what a non-iframed template would have inherited |
| `--checkout-border-radius` | A single length, e.g. `3px` | The computed corner radius of the payment method buttons |

**Always read them through `var()` with a fallback.** Either token may be absent — a store that never customized its checkout has nothing to forward, and checkout drops any value it cannot validate. The fallback is what keeps your template whole in that case, so make it the value your own design calls for:

```css
.pay {
  font-family: var(--checkout-font-family, sans-serif);
}

.pay__logo {
  border-radius: var(--checkout-border-radius, 0);
}
```

The properties are declared on your container, so they are visible to every selector in `style.css`. Checkout only declares them — it never applies `font-family` or `border-radius` to your markup itself. Which properties consume a token, and where, stays your decision.

Two limits worth knowing before you rely on them:

- **`--checkout-font-family` delivers a name, not a font file.** The document's `Content-Security-Policy` is `default-src 'none'`, and your bundle may not reference external URLs, so `@font-face` cannot load inside the iframe. A forwarded family renders only where it is already installed on the shopper's device. Keep a generic family (`sans-serif`) at the end of your fallback stack and design so either outcome looks right.
- **There is no color token, by design.** Your template is the payment method's own surface, and its brand colors are yours to set. A store-driven color would also produce contrast pairings you never tested.

To exercise the tokenized branch locally, add a `themeTokens` object to [`preview.config.json`](./preview.config.json). Only the two names above are accepted; anything else is reported as an error so a typo does not look like a broken feature.

```json
{
  "bundleDir": "reference",
  "defaultLocale": "pt-BR",
  "themeTokens": {
    "--checkout-font-family": "Georgia, serif",
    "--checkout-border-radius": "12px"
  }
}
```

Remove the object (or individual keys) to check how your template looks with its own fallbacks. Both states ship to real stores, so both deserve a look.

## Store country

Checkout sets `data-payment-template-store-country` on the container that wraps your markup. The value is the country of the **store**, not of the shopper: three uppercase letters, ISO 3166-1 alpha-3, such as `BRA`, `COL` or `PER`. Use it in `style.css` to choose what each country sees.

The attribute may be absent. Write your default first, then the exceptions. The default must be right on its own.

In `index.html`, keep every variant in the markup, each with its own class and translation key:

```html
<p class="pay__notice" data-i18n="pay.notice">Pay in a few seconds.</p>
<p class="pay__notice-co" data-i18n="pay.noticeCo">Pay with your Colombian bank.</p>
```

In `style.css`, hide the exception by default and show it in its country:

```css
.pay__notice-co { display: none; }

[data-payment-template-store-country="COL"] .pay__notice-co { display: block; }
[data-payment-template-store-country="COL"] .pay__notice { display: none; }
```

Add `pay.notice` and `pay.noticeCo` to **every** `i18n-{locale}.json`: text follows the shopper's language, not the store's country.

- **Do not start a selector with `:not([data-payment-template-store-country…])`.** `:not([…]) .x` always matches, because `<body>` does not have the attribute. Use the default rule instead.
- A country rule is more specific than a plain class rule. It also wins over a plain class rule inside `@media`. Repeat the country selector inside `@media` when you need both.
- The value is case-sensitive. `"col"` and `"CO"` never match, and validation does not report the typo.
- Do not nest rules inside the country selector as `[…] { .x { … } }`. Validation rejects that form.
- Use `display: none` to hide. It removes the space and hides the content from screen readers. `visibility: hidden` and `opacity: 0` keep the space, and `opacity: 0` is still read aloud.
- Never hide everything in one country. The frame stays, empty.
- **Hidden is not secret.** The content of every country is in the HTML and in `style.css` in every store. Do not put private data there.
- A hidden `<img>` can still be downloaded. For a country-specific image, prefer `background: url(asset-….png)` inside the country rule: only the matching one is downloaded. All images count toward the 1 MB limit.
- Do not set any `data-payment-template-*` attribute in `index.html`. Validation rejects it.

### Testing each country

Add `storeCountry` to [`preview.config.json`](./preview.config.json) and save. The preview reloads, with no `grunt` restart.

```json
{
  "bundleDir": "reference",
  "defaultLocale": "pt-BR",
  "storeCountry": "COL"
}
```

1. Set a country that has a rule in `style.css`. Repeat for each one.
2. Set a country with no rule. The default must show.
3. Remove the key. There is no attribute, and the default must show. This state also ships to real stores.

A value that is not three uppercase letters is reported as an error. A misspelled key, such as `storecountry`, is ignored.

## Size and type limits

| Item | Limit |
| --- | --- |
| Whole template bundle (HTML + CSS + assets + i18n) | ≤ **1 MB** |
| `index.html` | ≤ **128 KB** |
| `style.css` | ≤ **128 KB** |
| Each `asset-*` | ≤ **256 KB** |
| Each `i18n-{locale}.json` | ≤ **64 KB** |
| Icon (optional) | ≤ **50 KB** |

An oversized file doesn't stop the local preview: it still previews, and local validation (the banner and `npm run validate:reference`, which always agree) reports the file's real size along with every other finding — up to a point, 4 MB for any single file:

- **`index.html`, `style.css` and the i18n files, up to 4 MB**, are read whole, by the preview and by validation alike. Every finding is about the real file, so a class or an asset used only further down an oversized `index.html` is not reported as unused. The preview renders the whole file too (`index.html` and the i18n files are inlined into the wrapped document, `style.css` is served as is), so an oversized one still looks fine there even though upload would reject it — the `maxFileSize` finding is how you learn about it.
- **An asset or the icon over its limit** is served to the preview whole, but validation reads only its first 256 KB (asset) or 50 KB (icon), plus its real size. What validation checks on an image — its type and, for the icon, its pixel size — is read from the start of the file, so that is enough; the one exception is a JPEG icon whose size header lies past its first 50 KB (behind large metadata), whose pixel size is simply not checked until the icon is back under its limit. The real size counts towards the 1 MB total.
- **Any single file over 4 MB** is beyond what local validation inspects. For `index.html`, `style.css`, an i18n file or an asset, validation reports just one `load` finding naming that file and its size, and the rest of the bundle's findings are not shown until it is back under 4 MB. An icon over 4 MB gets its own `icon` finding instead, and the rest of the findings are still shown. In the preview, a text file that large is cut off at its limit: an `index.html` over 4 MB shows only its first 128 KB, and an i18n file over 4 MB is cut down to its first 64 KB, which is invalid JSON, so the preview can't render until it shrinks. `style.css`, assets and the icon are still served whole.

Images are verified by file content (magic bytes), not by extension. SVG **files** are not allowed; inline `<svg>` markup in HTML is permitted within the HTML allow list.

The local preview also clamps the iframe's rendered height to a maximum of **2000 px** (and a minimum of 40 px) — see `clampHeight` in `src/assets/libs/template-host.js`. This is a display behavior of the local preview server only; it is not a rule `npm run validate:reference` (or the upload-time validator) checks.

## Validation

Install dependencies from the repository root, then run:

```bash
npm run validate:reference
```

This runs `@vtex/payment-templates-core` against the bundle configured in `template/preview.config.json`. A passing run prints `validate: ok — template at template/<bundleDir>` (with a warning count in parentheses if any warnings apply). A failing run prints the count of errors/warnings followed by one line per finding, with a `file:line:column` location when the rule reports one:

```
validate: failed (1 error) — template at template/reference
  [error] htmlSafety index.html:1:1 — <script> is never allowed in a payment template. Author scripting and embedded content are forbidden.
```

For CI, run `npm run -s validate:reference -- --json` to print the raw `{ ok, errors }` result instead. The `-s` keeps npm's own `> payment-mocker@… validate:reference` header out of stdout, so the output is pure JSON you can pipe to `jq`; `node scripts/validate-reference.js --json` is the equivalent without npm.

Local validation is for feedback only. VTEX runs the same validator on upload before anything is published.

## Local preview

```bash
grunt
```

Open [http://localhost:8080/](http://localhost:8080/). `grunt` runs `@vtex/payment-templates-core` on your bundle and starts the server either way — a failing bundle still previews, with errors reported in the terminal and as a banner in the checkout shell.

The payment step renders your bundle in an iframe with `sandbox="allow-scripts"`, applies translations from the wrapped document, resizes on content changes, and accepts locale switches via `postMessage` — matching the checkout host contract.

Images inside the iframe may use bundle-local files. Inline SVG in CSS `url(data:…)` is not supported.

Configure `bundleDir`, `defaultLocale`, optional `icon`, optional `displayName`, optional `themeTokens` (see "Theming tokens" above), and optional `storeCountry` (see "Store country" above) in [`preview.config.json`](./preview.config.json).

Example:

```json
{
  "bundleDir": "reference",
  "defaultLocale": "pt-BR",
  "icon": "icon.png",
  "displayName": {
    "pt-BR": "Example Pay",
    "en-US": "Example Pay"
  }
}
```

`icon` is a path relative to `template/` (this directory), not to the bundle folder — matching "stored separately from the versioned bundle" above. Change it to any raster file placed directly under `template/`; the checkout shell preview updates on reload.

## Submitting a template

Deliver the bundle folder to your VTEX partnership contact together with:

- `defaultLocale` (required)
- Optional `icon` file
- Optional `displayName-{locale}` fields for each locale you support

Do not rename `index.html` or `style.css`. Keep asset names stable and referenced.

## Reference example

The [`reference/`](./reference/) directory contains:

- `index.html` with `data-i18n` on all user-visible strings
- `style.css` with bundle-local asset references, and both theming tokens read through `var()` with fallbacks
- `asset-logo.png` and `asset-badge.png`
- `i18n-pt-BR.json` and `i18n-en-US.json` with matching keys
- `defaultLocale = pt-BR` (set in `preview.config.json` and documented above)

Use it as the canonical starting point for new templates.
