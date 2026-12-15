import { normalizeHttpsUrl } from "../site/logic.js";

export const OPTIONAL_STRING_FIELDS = ["work", "locator", "translator", "url"];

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

    for (const field of ["text", "author"]) {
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

    if (
      typeof entry.url === "string" &&
      entry.url.trim() &&
      !normalizeHttpsUrl(entry.url)
    ) {
      throw new Error(`quotes[${i}].url must be an https URL`);
    }
  }

  return quotes;
}
