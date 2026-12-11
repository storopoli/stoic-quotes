# Stoic Quotes

[![CC0](https://img.shields.io/badge/License-CC0-lightgrey.svg)](https://creativecommons.org/publicdomain/zero/1.0/)
[![MIT](https://img.shields.io/badge/License-MIT-lightgrey.svg)](https://opensource.org/license/mit/)

A static web page and installable PWA that displays a random quote from Stoic
philosophy, live at [stoic.storopoli.com](https://stoic.storopoli.com). Built
with plain HTML, vanilla JavaScript, and [Tailwind CSS](https://tailwindcss.com/)
using the [Satoshi](https://www.fontshare.com/fonts/satoshi) typeface.

<!-- markdownlint-disable MD033 -->
<div align="center">
    <img src="screenshot.png" alt="Stoic Quotes displaying a quote on a dark card with a refresh button and repository link" width="300"/>
</div>
<!-- markdownlint-enable MD033 -->

## Quotes and data format

All quotes are stored in [`data/quotes.json`](data/quotes.json) as a JSON array
of objects. Each entry has two required fields and up to four optional citation
fields:

```json
{
  "text": "Put an end once for all to this discussion of what a good man should be, and be one.",
  "author": "Marcus Aurelius",
  "work": "Meditations",
  "locator": "10.16",
  "translator": "C. R. Haines",
  "url": "https://archive.org/details/communingswithhi00marc"
}
```

- `text` (required): non-empty, trimmed quote text.
- `author` (required): non-empty, trimmed author name.
- `work`, `locator`, `translator`, `url` (optional strings): primary-source
  citation metadata. When `work` is present, the site displays `work` (and
  `locator`, if present) discreetly below the author.

## Proposing a quote

To propose a new quote or fix an existing attribution, open a pull request
editing `data/quotes.json` (or open an issue). Include the primary source
(`work` and `locator`, plus `translator` and `url` if available) so the text
and attribution can be checked against the original work, and run `npm test`
before submitting.

## Development

Requires Node.js 22 or newer (see `.nvmrc`).

```sh
npm ci          # install dev dependencies (Tailwind CSS CLI)
npm run dev     # build dist/ and serve locally at http://127.0.0.1:8080/
npm run build   # validate data/quotes.json, compile CSS, and emit dist/
npm test        # run unit tests and data validation with node --test
```

`site/icon.svg` is the source icon for the favicon and PWA icons; the PNG icons
under `site/` can be regenerated from it using `scripts/render-icons.mjs`.

## License

This content is licensed under a
[Creative Commons Public Domain CC0 1.0 License](https://creativecommons.org/publicdomain/zero/1.0/).

The source code is licensed under a
[MIT License](https://opensource.org/license/mit/).

[![CC0](https://licensebuttons.net/l/zero/1.0/88x31.png)](https://creativecommons.org/publicdomain/zero/1.0/)
[![MIT](https://upload.wikimedia.org/wikipedia/commons/f/f8/License_icon-mit-88x31-2.svg)](https://opensource.org/license/mit/)
