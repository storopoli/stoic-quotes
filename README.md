# Stoic Quotes

[![CC0](https://img.shields.io/badge/License-CC0-lightgrey.svg)](https://creativecommons.org/publicdomain/zero/1.0/)
[![MIT](https://img.shields.io/badge/License-MIT-lightgrey.svg)](https://opensource.org/license/mit/)

A static web page and installable PWA that displays a random quote from a
short, curated roster of Stoic quotes, live at
[stoic.storopoli.com](https://stoic.storopoli.com). Built with plain HTML,
vanilla JavaScript, and [Tailwind CSS](https://tailwindcss.com/) using the
[Satoshi](https://www.fontshare.com/fonts/satoshi) typeface by Indian Type
Foundry, self-hosted under `site/fonts/`.

<!-- markdownlint-disable MD033 -->
<div align="center">
    <img src="screenshot.png" alt="Stoic Quotes displaying a quote on a dark card with a refresh button and repository link" width="300"/>
</div>
<!-- markdownlint-enable MD033 -->

## Curation

This is a small, curated roster, not a compendium. A quote stays only if it is
short enough to read in one glance, makes sense without its context, and is
worth stopping for. Cutting a weak quote is as welcome as adding a strong one.

Every quote is checked against its primary source:

- **Authors**: mostly Marcus Aurelius, Epictetus, and Seneca, plus the
  occasional line from another Stoic. A saying that survives only through a
  later writer is cited through that writer (for example, Zeno through
  Diogenes Laertius).
- **Wording**: a public-domain translation is used verbatim when it reads well
  in modern English. "Public domain" here means published before 1931, so in
  the public domain in the United States. Excerpts may start or stop
  mid-sentence, but words are never changed.
- **Own translations**: when no public-domain translation reads well, the quote
  is translated afresh from the Greek or Latin for this project and marked
  `Own translation from the Greek` or `Own translation from the Latin`. These
  aim to be faithful first, so a few differ from the wording made popular by
  modern copyrighted translations: *Meditations* 7.59 reads "Dig within", as
  the Greek does, not "Look within".
- **Left out**: lines that cannot be traced to a Stoic text, however widely
  they are shared, and wording taken from translations still in copyright.

## Quotes and data format

All quotes are stored in [`data/quotes.json`](data/quotes.json) as a JSON array
of objects:

```json
{
  "text": "Put an end once for all to this discussion of what a good man should be, and be one.",
  "author": "Marcus Aurelius",
  "work": "Meditations",
  "locator": "10.16",
  "translator": "C. R. Haines (1916)",
  "url": "https://archive.org/details/communingswithhi00marc"
}
```

- `text`: the quote, at most 35 words.
- `author`: who said it.
- `work` and `locator`: where it is found, such as `Meditations` and `10.16`.
  The site shows both below the author, alongside the translator, linked to
  `url` when present.
- `translator`: the translator and the year of publication, or one of the two
  own-translation labels above.
- `url`: where the wording can be checked. For a public-domain translation this
  is that translation; for an own translation it is the Greek or Latin text.

`npm test` checks that every entry has all six fields, stays within the length
limit, names an author on the roster in `scripts/validate.mjs`, and that the
file has no duplicates or invisible characters. Two wordings of the same line
count as a duplicate when at least half their words are the same.

## Proposing a quote

To propose a quote, fix an attribution, or suggest a cut, open a pull request
editing `data/quotes.json` (or open an issue). Fill in all six fields so the
text and attribution can be checked against the original work, and run
`npm test` before submitting.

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
