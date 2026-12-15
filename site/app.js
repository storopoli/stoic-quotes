import { formatCitation, normalizeHttpsUrl, pickNextIndex } from "./logic.js";

const CITATION_LINK_CLASS =
  "underline decoration-white/40 underline-offset-2 hover:text-white hover:decoration-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const RESIZE_DEBOUNCE_MS = 150;
const STAGE_HEIGHT_PROPERTY = "--quote-reserved-height";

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

function toPixels(value) {
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Width available to the card's border box: the stage's parent content box
 * minus the stage's own insets and the card's horizontal margins.
 */
function getAvailableCardWidth(card) {
  const stage = card.parentElement;
  const container = stage?.parentElement ?? document.body;
  const cardStyles = getComputedStyle(card);
  const stageStyles = stage ? getComputedStyle(stage) : null;
  const containerStyles = getComputedStyle(container);

  const containerPadding =
    toPixels(containerStyles.paddingLeft) +
    toPixels(containerStyles.paddingRight);
  const stageInset = stageStyles
    ? toPixels(stageStyles.paddingLeft) +
      toPixels(stageStyles.paddingRight) +
      toPixels(stageStyles.borderLeftWidth) +
      toPixels(stageStyles.borderRightWidth)
    : 0;
  const cardMargin =
    toPixels(cardStyles.marginLeft) + toPixels(cardStyles.marginRight);

  return Math.max(
    0,
    container.clientWidth - containerPadding - stageInset - cardMargin,
  );
}

/**
 * Reserve room for the tallest quote so the refresh button stays put when the
 * quote changes. A single hidden copy of the card is measured offscreen for
 * every quote; the tallest height is exposed on the stage as a custom property
 * and capped in CSS for small screens (see .quote-stage in styles.css).
 */
function reserveSpace(card, quotes) {
  const stage = card.parentElement;
  if (!stage) {
    return;
  }

  const sizer = card.cloneNode(true);
  sizer.classList.add("quote-sizer");
  sizer.setAttribute("aria-hidden", "true");
  sizer.removeAttribute("id");
  for (const el of sizer.querySelectorAll("[id], [aria-live]")) {
    el.removeAttribute("id");
    el.removeAttribute("aria-live");
    el.removeAttribute("aria-atomic");
  }

  const host = stage.parentElement ?? document.body;
  host.append(sizer);
  const sizerParts = findParts(sizer);

  const measure = () => {
    const width = getAvailableCardWidth(card);
    if (width > 0) {
      sizer.style.width = `${width}px`;
    }

    let tallest = 0;
    for (const entry of quotes) {
      renderQuote(entry, sizerParts);
      tallest = Math.max(tallest, sizer.getBoundingClientRect().height);
    }
    stage.style.setProperty(
      STAGE_HEIGHT_PROPERTY,
      `${Math.ceil(tallest)}px`,
    );
  };

  let resizeTimer = 0;
  const scheduleMeasure = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measure, RESIZE_DEBOUNCE_MS);
  };

  measure();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(measure).catch(() => {});
  }
  window.addEventListener("resize", scheduleMeasure);
  window.addEventListener("orientationchange", scheduleMeasure);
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
