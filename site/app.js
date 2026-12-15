import { formatCitation, pickNextIndex } from "./logic.js";

function findParts(root) {
  return {
    text: root.querySelector("#quote-text"),
    author: root.querySelector("#quote-author"),
    citation: root.querySelector("#quote-citation"),
  };
}

function renderQuote(entry, els) {
  els.text.textContent = entry.text;
  els.author.textContent = entry.author;
  const citation = formatCitation(entry);
  els.citation.textContent = citation;
  els.citation.hidden = !citation;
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
