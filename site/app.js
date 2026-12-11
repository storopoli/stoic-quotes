import { formatCitation, pickNextIndex } from "./logic.js";

function renderQuote(entry, els) {
  els.text.textContent = entry.text;
  els.author.textContent = entry.author;
  const citation = formatCitation(entry);
  els.citation.textContent = citation;
  els.citation.hidden = !citation;
}

function init(quotes) {
  const text = document.getElementById("quote-text");
  const author = document.getElementById("quote-author");
  const citation = document.getElementById("quote-citation");
  const button = document.getElementById("refresh-btn");
  if (!text || !author || !citation || !Array.isArray(quotes) || !quotes.length) {
    return;
  }

  const els = { text, author, citation };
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
