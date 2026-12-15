import { formatCitation, normalizeHttpsUrl, pickNextIndex } from "./logic.js";

const CITATION_LINK_CLASS =
  "underline decoration-white/40 underline-offset-2 hover:text-white hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function findParts(root) {
  return {
    live: root.querySelector("figure"),
    text: root.querySelector("#quote-text"),
    author: root.querySelector("#quote-author"),
    citation: root.querySelector("#quote-citation"),
  };
}

function renderCitation(entry, citationEl) {
  const citation = formatCitation(entry);
  citationEl.hidden = !citation;
  citationEl.replaceChildren();
  if (!citation) {
    return;
  }

  const sourceUrl = normalizeHttpsUrl(entry.url);
  if (!sourceUrl) {
    citationEl.textContent = citation;
    return;
  }

  const link = document.createElement("a");
  link.href = sourceUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.className = CITATION_LINK_CLASS;
  link.textContent = citation;

  const newTab = document.createElement("span");
  newTab.className = "sr-only";
  newTab.textContent = " (opens in a new tab)";
  link.append(newTab);

  citationEl.append(link);
}

function renderQuote(entry, els) {
  els.text.textContent = entry.text;
  els.author.textContent = entry.author;
  renderCitation(entry, els.citation);
}

/**
 * Reserve room for the tallest quote: stack a hidden copy of the card for
 * every quote in the card's grid cell (see .quote-stage in styles.css), so the
 * layout below the card does not move when the quote changes.
 */
function reserveSpace(card, quotes) {
  const sizers = document.createElement("div");
  sizers.className = "quote-sizers";
  sizers.setAttribute("aria-hidden", "true");
  for (const entry of quotes) {
    const copy = card.cloneNode(true);
    renderQuote(entry, findParts(copy));
    copy.removeAttribute("id");
    for (const el of copy.querySelectorAll("[id], [aria-live]")) {
      el.removeAttribute("id");
      el.removeAttribute("aria-live");
      el.removeAttribute("aria-atomic");
    }
    sizers.append(copy);
  }
  card.after(sizers);
}

function init(quotes) {
  const card = document.getElementById("quote-card");
  const button = document.getElementById("refresh-btn");
  if (!card || !Array.isArray(quotes) || !quotes.length) {
    return;
  }
  const els = findParts(card);
  if (!els.text || !els.author || !els.citation) {
    return;
  }

  if (button) {
    reserveSpace(card, quotes);
  }
  let currentIndex = pickNextIndex(quotes.length, null);
  renderQuote(quotes[currentIndex], els);

  // Enable live announcements only after the initial render, so loading the
  // page does not make screen readers announce the fallback quote twice.
  if (els.live) {
    els.live.setAttribute("aria-live", "polite");
    els.live.setAttribute("aria-atomic", "true");
  }

  if (button) {
    button.addEventListener("click", () => {
      currentIndex = pickNextIndex(quotes.length, currentIndex);
      renderQuote(quotes[currentIndex], els);
    });
  }

  if ("serviceWorker" in navigator) {
    const register = () => {
      navigator.serviceWorker
        .register("./sw.js", { scope: "./" })
        .catch(() => {});
    };
    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
    }
  }
}

window.__stoicInit = () => init(QUOTES);
