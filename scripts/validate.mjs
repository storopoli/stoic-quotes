export const REQUIRED_STRING_FIELDS = ["text", "author"];
export const OPTIONAL_STRING_FIELDS = ["work", "locator", "translator", "url"];
export const DATA_FIELDS = [
  ...REQUIRED_STRING_FIELDS,
  ...OPTIONAL_STRING_FIELDS,
];

export const MAX_QUOTE_WORDS = 35;
export const HTTPS_URL_PATTERN = /^https:\/\/\S+$/;
// Control characters, no-break and exotic spaces, zero-width characters,
// bidi marks, and the byte order mark.
export const INVISIBLE_CHARACTER_PATTERN =
  /[\u0000-\u001f\u007f-\u00a0\u00ad\u1680\u180e\u2000-\u200f\u2028-\u202f\u205f-\u2064\u3000\ufeff]/;
export const DOUBLED_SPACE_PATTERN = / {2}/;

export const ROSTER_AUTHORS = [
  "Marcus Aurelius",
  "Epictetus",
  "Seneca",
  "Zeno of Citium",
  "Hecato of Rhodes",
  "Musonius Rufus",
];

export function findRosterAuthorErrors(quotes) {
  const roster = ROSTER_AUTHORS.join(", ");
  const errors = [];
  for (let i = 0; i < quotes.length; i += 1) {
    const author = quotes[i].author;
    if (ROSTER_AUTHORS.includes(author)) continue;
    errors.push({
      i,
      message:
        `quotes[${i}] author "${author}" is not on the roster (${roster}). ` +
        `Add the name to ROSTER_AUTHORS in scripts/validate.mjs only if the line is theirs and they are a Stoic.`,
    });
  }
  return errors;
}

const NEAR_DUPLICATE_TOKEN_OVERLAP = 0.5;

function quoteKey(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function tokenSet(text) {
  return new Set(quoteKey(text).split(" ").filter(Boolean));
}

function tokenOverlap(left, right) {
  let shared = 0;
  for (const token of left) {
    if (right.has(token)) shared += 1;
  }
  const union = left.size + right.size - shared;
  return union === 0 ? 0 : shared / union;
}

export function findQuoteDuplicates(quotes) {
  const errors = [];
  const seen = new Map();
  const sets = quotes.map((entry) => tokenSet(entry.text));

  for (let i = 0; i < quotes.length; i += 1) {
    const key = quoteKey(quotes[i].text);
    if (seen.has(key)) {
      const earlier = seen.get(key);
      errors.push({
        i,
        earlier,
        message:
          `quotes[${i}] repeats quotes[${earlier}]. ` +
          `Delete one entry from data/quotes.json.`,
      });
    } else {
      seen.set(key, i);
    }
  }

  for (let i = 0; i < quotes.length; i += 1) {
    for (let j = i + 1; j < quotes.length; j += 1) {
      if (quoteKey(quotes[i].text) === quoteKey(quotes[j].text)) continue;
      const score = tokenOverlap(sets[i], sets[j]);
      if (score < NEAR_DUPLICATE_TOKEN_OVERLAP) continue;
      const percent = Math.round(score * 100);
      errors.push({
        i: j,
        earlier: i,
        message:
          `quotes[${j}] repeats the wording of quotes[${i}] ` +
          `(${percent}% of the words are the same). ` +
          `Delete one entry from data/quotes.json.`,
      });
    }
  }

  return errors;
}

/**
 * Structurally validate parsed quotes data.
 * Throws an Error describing the first invalid value.
 *
 * @param {unknown} quotes
 * @returns {Array<{ text: string, author: string, work?: string, locator?: string, translator?: string, url?: string }>}
 */
export function validateQuotes(quotes) {
  if (!Array.isArray(quotes)) {
    throw new Error("quotes.json must contain a JSON array");
  }
  if (quotes.length === 0) {
    throw new Error("quotes.json must not be empty");
  }

  for (let i = 0; i < quotes.length; i += 1) {
    const entry = quotes[i];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error(`quotes[${i}] must be an object`);
    }

    for (const field of REQUIRED_STRING_FIELDS) {
      const value = entry[field];
      if (typeof value !== "string") {
        throw new Error(`quotes[${i}].${field} must be a string`);
      }
      if (value.length === 0 || value.trim() !== value) {
        throw new Error(
          `quotes[${i}].${field} must be a non-empty trimmed string`,
        );
      }
    }

    for (const field of OPTIONAL_STRING_FIELDS) {
      if (field in entry && entry[field] !== undefined) {
        if (typeof entry[field] !== "string") {
          throw new Error(`quotes[${i}].${field} must be a string when present`);
        }
      }
    }
  }

  return quotes;
}

/**
 * Validate parsed quotes data against the full data-file contract.
 * Throws an Error describing the first invalid value.
 *
 * Unlike `validateQuotes`, which accepts minimal `{ text, author }` entries,
 * this requires all six fields, known fields only, a short quote, an https
 * URL, and no invisible, control, bidi, or doubled-space characters.
 *
 * @param {unknown} quotes
 * @returns {Array<{ text: string, author: string, work: string, locator: string, translator: string, url: string }>}
 */
export function validateQuoteDataset(quotes) {
  validateQuotes(quotes);
  const knownFields = new Set(DATA_FIELDS);

  for (let i = 0; i < quotes.length; i += 1) {
    const entry = quotes[i];

    for (const key of Object.keys(entry)) {
      if (!knownFields.has(key)) {
        throw new Error(`quotes[${i}] has unknown field "${key}"`);
      }
    }

    for (const field of OPTIONAL_STRING_FIELDS) {
      const value = entry[field];
      if (
        typeof value !== "string" ||
        value.length === 0 ||
        value.trim() !== value
      ) {
        throw new Error(
          `quotes[${i}].${field} must be a non-empty trimmed string`,
        );
      }
    }

    const words = entry.text.split(/\s+/).length;
    if (words > MAX_QUOTE_WORDS) {
      throw new Error(
        `quotes[${i}].text has ${words} words; the limit is ${MAX_QUOTE_WORDS}`,
      );
    }

    if (!HTTPS_URL_PATTERN.test(entry.url)) {
      throw new Error(
        `quotes[${i}].url must be an https URL without whitespace`,
      );
    }

    for (const field of DATA_FIELDS) {
      const value = entry[field];
      if (INVISIBLE_CHARACTER_PATTERN.test(value)) {
        throw new Error(
          `quotes[${i}].${field} contains invisible, control, or bidi characters`,
        );
      }
      if (DOUBLED_SPACE_PATTERN.test(value)) {
        throw new Error(`quotes[${i}].${field} contains doubled spaces`);
      }
    }
  }

  return quotes;
}
