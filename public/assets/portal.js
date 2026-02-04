const tokenKey = "lumenPortalToken";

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

function formatUGX(amount) {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return "UGX " + safeAmount.toLocaleString("en-US");
}

function setupImageFallbacks() {
  document.querySelectorAll("img[data-fallback]").forEach((img) => {
    img.addEventListener("error", () => {
      if (img.dataset.fallback) {
        img.src = img.dataset.fallback;
      }
    });
  });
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
}

function showStatus(message, type) {
  const status = document.getElementById("portal-status");
  if (!status) {
    return;
  }
  status.textContent = message;
  status.classList.remove("error", "success");
  if (type) {
    status.classList.add(type);
  }
}

function buildGallery(files) {
  const galleryGrid = document.getElementById("portal-gallery");
  if (!galleryGrid) {
    return;
  }
  galleryGrid.innerHTML = "";

  if (!files || !files.length) {
    const empty = document.createElement("p");
    empty.className = "muted";
    empty.textContent = "No gallery files uploaded yet.";
    galleryGrid.appendChild(empty);
    return;
  }

  files.forEach((file, index) => {
    const item = document.createElement("div");
    item.className = "gallery-item";

    const img = document.createElement("img");
    img.src = file.file_url;
    img.alt = file.original_name || `Gallery image ${index + 1}`;

    const link = document.createElement("a");
    link.href = file.file_url;
    link.className = "btn btn-outline";
    link.textContent = "Download";
    link.setAttribute("download", "");

    item.appendChild(img);
    item.appendChild(link);
    galleryGrid.appendChild(item);
  });
}

function showDashboard(data) {
  const portalHero = document.querySelector(".portal-hero");
  if (portalHero) {
    portalHero.hidden = true;
  }

  const dashboard = document.getElementById("portal-dashboard");
  if (dashboard) {
    dashboard.hidden = false;
  }

  const welcome = document.getElementById("portal-welcome");
  if (welcome) {
    welcome.textContent = `Welcome, ${data.client.name}`;
  }

  const note = document.getElementById("portal-booking-note");
  if (note) {
    const status = String(data.booking.status || "").toLowerCase();
    if (status === "pending") {
      note.textContent = "Your booking request is pending approval. We'll email you once approved.";
    } else if (status === "approved") {
      note.textContent = "Your booking is approved. An invoice has been sent to your email.";
    } else if (status === "confirmed") {
      note.textContent = "Your booking is confirmed. We will contact you about next steps.";
    } else {
      note.textContent = "Your gallery is ready for download.";
    }
  }

  document.getElementById("portal-package").textContent = data.booking.packageName;
  document.getElementById("portal-date").textContent = data.booking.eventDate;
  document.getElementById("portal-total").textContent = formatUGX(data.booking.total);
  document.getElementById("portal-deposit").textContent = formatUGX(data.booking.depositPaid);
  document.getElementById("portal-balance").textContent = formatUGX(data.booking.balance);

  buildGallery(data.gallery);
}

async function loadPortal(token) {
  const response = await fetch(apiUrl("/api/portal/me"), {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  if (!response.ok) {
    localStorage.removeItem(tokenKey);
    return false;
  }

  const data = await response.json();
  showDashboard(data);
  return true;
}

function initPortal() {
  const loginForm = document.getElementById("portal-login");
  const logoutButton = document.getElementById("portal-logout");

  const existingToken = localStorage.getItem(tokenKey);
  if (existingToken) {
    loadPortal(existingToken).catch(() => {});
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const username = document.getElementById("portal-name").value.trim();
      const password = document.getElementById("portal-password").value.trim();

      if (!username || !password) {
        showStatus("Enter your name and password.", "error");
        return;
      }

      try {
        showStatus("Signing in...", "");
        const response = await fetch(apiUrl("/api/portal/login"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ username, password })
        });

        const result = await response.json();
        if (!response.ok) {
          showStatus(result.error || "Invalid login.", "error");
          return;
        }

        localStorage.setItem(tokenKey, result.token);
        showStatus("Login successful.", "success");
        await loadPortal(result.token);
      } catch (error) {
        showStatus("Unable to sign in. Please try again.", "error");
      }
    });
  }

  if (logoutButton) {
    logoutButton.addEventListener("click", () => {
      localStorage.removeItem(tokenKey);
      window.location.reload();
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setupImageFallbacks();
  setupReveals();
  initPortal();
});
