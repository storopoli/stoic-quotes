export const OPTIONAL_STRING_FIELDS = ["work", "locator", "translator", "url"];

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
  }

  return quotes;
}
