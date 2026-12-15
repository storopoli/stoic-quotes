/**
 * Pick a random index in [0, count - 1], excluding currentIndex when count > 1.
 *
 * @param {number} count
 * @param {number | null} [currentIndex]
 * @param {() => number} [random]
 * @returns {number}
 */
export function pickNextIndex(
  count,
  currentIndex = null,
  random = Math.random,
) {
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError("count must be a positive integer");
  }
  if (count === 1) {
    return 0;
  }

  const hasCurrent =
    Number.isInteger(currentIndex) && currentIndex >= 0 && currentIndex < count;
  const upper = hasCurrent ? count - 1 : count;
  const candidate = Math.min(Math.floor(random() * upper), upper - 1);
  return hasCurrent && candidate >= currentIndex ? candidate + 1 : candidate;
}

/**
 * Return a trimmed https URL, or an empty string when the value is missing,
 * blank, malformed, or uses any other scheme.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeHttpsUrl(value) {
  if (typeof value !== "string") {
    return "";
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }
  try {
    return new URL(trimmed).protocol === "https:" ? trimmed : "";
  } catch {
    return "";
  }
}

/**
 * Format an optional citation line from `work`, `locator`, and `translator`.
 * Returns an empty string when `work` is absent or blank.
 *
 * @param {{ work?: string, locator?: string, translator?: string } | null | undefined} entry
 * @returns {string}
 */
export function formatCitation(entry) {
  if (!entry || typeof entry.work !== "string") {
    return "";
  }
  const work = entry.work.trim();
  if (!work) {
    return "";
  }
  const locator = typeof entry.locator === "string" ? entry.locator.trim() : "";
  let citation = locator ? `${work} ${locator}` : work;
  const translator =
    typeof entry.translator === "string" ? entry.translator.trim() : "";
  if (translator) {
    citation += ` · ${translator}`;
  }
  return citation;
}
