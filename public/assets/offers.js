function isPrivateHost(hostname) {
  if (!hostname) {
    return false;
  }
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]") {
    return true;
  }
  const match = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) {
    return false;
  }
  const octets = match.slice(1).map((value) => Number(value));
  if (octets.some((value) => Number.isNaN(value) || value > 255)) {
    return false;
  }
  if (octets[0] === 10) {
    return true;
  }
  if (octets[0] === 192 && octets[1] === 168) {
    return true;
  }
  if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) {
    return true;
  }
  return false;
}

const apiBase = (() => {
  if (window.API_BASE_URL) {
    return String(window.API_BASE_URL).replace(/\/$/, "");
  }
  if (window.location.protocol === "file:") {
    return "http://localhost:3000";
  }
  const { protocol, hostname } = window.location;
  if (isPrivateHost(hostname)) {
    return `${protocol}//${hostname}:3000`;
  }
  return "";
})();

function apiUrl(path) {
  if (!apiBase) {
    return path;
  }
  return `${apiBase}${path}`;
}

function setupReveals() {
  const observer = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 })
    : null;

  const revealElements = document.querySelectorAll(".reveal");
  if (!observer) {
    revealElements.forEach((el) => el.classList.add("visible"));
    return;
  }

  revealElements.forEach((el) => observer.observe(el));

  document.querySelectorAll(".stagger").forEach((group) => {
    Array.from(group.children).forEach((child, index) => {
      child.classList.add("reveal");
      child.style.transitionDelay = `${index * 60}ms`;
      observer.observe(child);
    });
  });
}

function formatDate(value) {
  if (!value) {
    return "";
  }
  if (typeof value === "string") {
    return value.slice(0, 10);
  }
  return new Date(value).toISOString().slice(0, 10);
}

function buildDateLabel(offer) {
  const start = formatDate(offer.starts_at);
  const end = formatDate(offer.ends_at);
  if (start && end) {
    return `Valid ${start} to ${end}`;
  }
  if (start) {
    return `Starts ${start}`;
  }
  if (end) {
    return `Ends ${end}`;
  }
  return "";
}

function renderOffers(offers) {
  const grid = document.getElementById("offers-grid");
  const status = document.getElementById("offers-status");
  if (!grid || !status) {
    return;
  }

  if (!offers.length) {
    grid.innerHTML = "";
    status.textContent = "No offers available right now. Check back soon.";
    return;
  }

  status.textContent = `${offers.length} offers available.`;
  grid.innerHTML = offers.map((offer) => {
    const dateLabel = buildDateLabel(offer);
    const ctaLabel = offer.cta_label || "Book this offer";
    const rawCtaUrl = offer.cta_url || "";
    const isExternal = /^https?:\/\//i.test(rawCtaUrl);
    let ctaUrl = rawCtaUrl.trim();
    if (!ctaUrl || (!isExternal && !ctaUrl.includes("{offerId}"))) {
      ctaUrl = `index.html?offer=${offer.id}#booking`;
    } else if (ctaUrl.includes("{offerId}")) {
      ctaUrl = ctaUrl.replace(/\{offerId\}/g, offer.id);
    }
    const price = offer.price || "Request pricing";
    const description = offer.description || "Contact us to secure this offer.";

    return `
      <article class="offer-card">
        <div class="offer-header">
          <span class="offer-tag">Special offer</span>
          <h3>${offer.title}</h3>
          <p class="muted">${description}</p>
        </div>
        <div class="offer-meta">
          <span class="offer-price">${price}</span>
          ${dateLabel ? `<span class="offer-date">${dateLabel}</span>` : ""}
        </div>
        <a class="btn btn-primary offer-cta" href="${ctaUrl}">${ctaLabel}</a>
      </article>
    `;
  }).join("");
}

async function loadOffers() {
  const status = document.getElementById("offers-status");
  try {
    const response = await fetch(apiUrl("/api/offers"));
    if (!response.ok) {
      throw new Error("Unable to load offers.");
    }
    const data = await response.json();
    renderOffers(data.offers || []);
  } catch (error) {
    if (status) {
      status.textContent = "Unable to load offers right now.";
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setupReveals();
  loadOffers();
});
