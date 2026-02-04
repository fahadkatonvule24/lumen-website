const tokenKey = "lumenAdminToken";
const STATUSES = ["pending", "approved", "confirmed", "in_progress", "editing", "delivered", "cancelled"];
const filterState = { startDate: "", endDate: "" };

function buildBookingsUrl(basePath) {
  const params = new URLSearchParams();
  if (filterState.startDate) {
    params.set("startDate", filterState.startDate);
  }
  if (filterState.endDate) {
    params.set("endDate", filterState.endDate);
  }
  const suffix = params.toString();
  return suffix ? `${basePath}?${suffix}` : basePath;
}

function formatUGX(amount) {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return "UGX " + safeAmount.toLocaleString("en-US");
}

function formatDateInput(value) {
  if (!value) {
    return "";
  }
  if (typeof value === "string") {
    return value.slice(0, 10);
  }
  return new Date(value).toISOString().slice(0, 10);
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
  const status = document.getElementById("admin-status");
  if (!status) {
    return;
  }
  status.textContent = message;
  status.classList.remove("error", "success");
  if (type) {
    status.classList.add(type);
  }
}

function adminFetch(url, options = {}) {
  const token = localStorage.getItem(tokenKey);
  if (!token) {
    return Promise.reject(new Error("Missing token"));
  }

  const headers = Object.assign({}, options.headers, {
    Authorization: `Bearer ${token}`
  });

  return fetch(url, Object.assign({}, options, { headers }));
}

function showDashboard() {
  const login = document.getElementById("admin-login");
  const dashboard = document.getElementById("admin-dashboard");
  if (login) {
    login.hidden = true;
  }
  if (dashboard) {
    dashboard.hidden = false;
  }
}

function showLogin() {
  const login = document.getElementById("admin-login");
  const dashboard = document.getElementById("admin-dashboard");
  if (login) {
    login.hidden = false;
  }
  if (dashboard) {
    dashboard.hidden = true;
  }
}

function renderStats(bookings) {
  const stats = document.getElementById("admin-stats");
  if (!stats) {
    return;
  }

  const totalRevenue = bookings.reduce((sum, booking) => sum + booking.total, 0);
  const totalPaid = bookings.reduce((sum, booking) => sum + booking.paidTotal, 0);
  const outstanding = totalRevenue - totalPaid;

  stats.innerHTML = `
    <div class="admin-stat">
      <span>Total bookings</span>
      <strong>${bookings.length}</strong>
    </div>
    <div class="admin-stat">
      <span>Total revenue</span>
      <strong>${formatUGX(totalRevenue)}</strong>
    </div>
    <div class="admin-stat">
      <span>Total paid</span>
      <strong>${formatUGX(totalPaid)}</strong>
    </div>
    <div class="admin-stat">
      <span>Outstanding</span>
      <strong>${formatUGX(outstanding)}</strong>
    </div>
  `;
}

function renderOffers(offers) {
  const container = document.getElementById("admin-offers");
  const summary = document.getElementById("offers-summary");
  if (!container || !summary) {
    return;
  }

  if (!offers.length) {
    container.innerHTML = "<p class=\"muted\">No offers yet.</p>";
    summary.textContent = "0 offers published.";
    return;
  }

  summary.textContent = `${offers.length} offers loaded.`;
  container.innerHTML = offers.map((offer) => {
    const statusLabel = offer.is_active ? "active" : "inactive";
    return `
      <article class="offer-card">
        <div class="offer-card-header">
          <div>
            <h3>${offer.title}</h3>
            <p class="muted">${offer.description || "No description provided."}</p>
          </div>
          <span class="status-pill">${statusLabel}</span>
        </div>
        <form class="offer-edit-form" data-offer-id="${offer.id}">
          <label>
            Offer title
            <input type="text" name="title" value="${offer.title}" required>
          </label>
          <label>
            Description
            <textarea name="description" rows="2">${offer.description || ""}</textarea>
          </label>
          <label>
            Price or value
            <input type="text" name="price" value="${offer.price || ""}">
          </label>
          <label>
            CTA label
            <input type="text" name="ctaLabel" value="${offer.cta_label || ""}">
          </label>
          <label>
            CTA link
            <input type="text" name="ctaUrl" value="${offer.cta_url || ""}">
          </label>
          <div class="form-row">
            <label>
              Starts on
              <input type="date" name="startsAt" value="${formatDateInput(offer.starts_at)}">
            </label>
            <label>
              Ends on
              <input type="date" name="endsAt" value="${formatDateInput(offer.ends_at)}">
            </label>
          </div>
          <label class="checkbox">
            <input type="checkbox" name="isActive" ${offer.is_active ? "checked" : ""}>
            Active
          </label>
          <div class="offer-actions">
            <button type="submit" class="btn btn-outline">Update offer</button>
            <button type="button" class="btn btn-danger offer-delete" data-offer-id="${offer.id}">Delete</button>
          </div>
        </form>
      </article>
    `;
  }).join("");

  container.querySelectorAll(".offer-edit-form").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const offerId = form.dataset.offerId;
      const payload = {
        title: form.querySelector("input[name=title]").value.trim(),
        description: form.querySelector("textarea[name=description]").value.trim(),
        price: form.querySelector("input[name=price]").value.trim(),
        ctaLabel: form.querySelector("input[name=ctaLabel]").value.trim(),
        ctaUrl: form.querySelector("input[name=ctaUrl]").value.trim(),
        startsAt: form.querySelector("input[name=startsAt]").value,
        endsAt: form.querySelector("input[name=endsAt]").value,
        isActive: form.querySelector("input[name=isActive]").checked
      };

      const response = await adminFetch(`/api/admin/offers/${offerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        showStatus(result.error || "Unable to update offer.", "error");
        return;
      }

      showStatus("Offer updated.", "success");
      await loadOffers();
    });
  });

  container.querySelectorAll(".offer-delete").forEach((button) => {
    button.addEventListener("click", async () => {
      const offerId = button.dataset.offerId;
      const confirmed = window.confirm("Delete this offer?");
      if (!confirmed) {
        return;
      }

      const response = await adminFetch(`/api/admin/offers/${offerId}`, {
        method: "DELETE"
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        showStatus(result.error || "Unable to delete offer.", "error");
        return;
      }

      showStatus("Offer deleted.", "success");
      await loadOffers();
    });
  });
}

async function loadOffers() {
  const summary = document.getElementById("offers-summary");
  if (summary) {
    summary.textContent = "Loading offers...";
  }

  const response = await adminFetch("/api/admin/offers");
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    if (summary) {
      summary.textContent = result.error || "Unable to load offers.";
    }
    return;
  }

  const data = await response.json();
  renderOffers(data.offers || []);
}

function renderBookings(bookings) {
  const container = document.getElementById("admin-bookings");
  if (!container) {
    return;
  }

  if (!bookings.length) {
    const emptyMessage = (filterState.startDate || filterState.endDate)
      ? "No bookings match that date range."
      : "No bookings yet.";
    container.innerHTML = `<p class="muted">${emptyMessage}</p>`;
    return;
  }

  container.innerHTML = bookings.map((booking) => {
    const payments = booking.payments
      .map((payment) => `${formatUGX(payment.amount)} - ${payment.method}`)
      .join("<br>") || "No payments";

    const gallery = booking.gallery
      .map((file) => `<a href=\"${file.file_url}\" target=\"_blank\">${file.original_name}</a>`)
      .join("<br>") || "No files";

    const statusOptions = STATUSES
      .map((status) => `<option value=\"${status}\" ${status === booking.status ? "selected" : ""}>${status}</option>`)
      .join("");

    return `
      <div class="admin-card">
        <div class="admin-card-header">
          <div>
            <h3>${booking.client.name}</h3>
            <p class="muted">${booking.packageName} | ${booking.eventDate} | ${booking.location}</p>
          </div>
          <span class="status-pill">${booking.status}</span>
        </div>
        <div class="admin-card-grid">
          <div>
            <p><strong>Username:</strong> ${booking.client.username}</p>
            <p><strong>Phone:</strong> ${booking.client.phone}</p>
            <p><strong>Email:</strong> ${booking.client.email || "-"}</p>
            <p><strong>Notes:</strong> ${booking.notes || "-"}</p>
          </div>
          <div>
            <p><strong>Total:</strong> ${formatUGX(booking.total)}</p>
            <p><strong>Deposit:</strong> ${formatUGX(booking.depositPaid)}</p>
            <p><strong>Paid:</strong> ${formatUGX(booking.paidTotal)}</p>
            <p><strong>Balance:</strong> ${formatUGX(booking.balance)}</p>
          </div>
          <div>
            <p><strong>Add-ons:</strong></p>
            <p>Albums: ${booking.albums}</p>
            <p>Board: ${formatUGX(booking.boardPrice)}</p>
            <p>Drone stills: ${booking.droneStills ? "Yes" : "No"}</p>
          </div>
        </div>

        <div class="admin-forms">
          <form class="status-form" data-booking-id="${booking.id}">
            <label>
              Status
              <select name="status">${statusOptions}</select>
            </label>
            <button type="submit" class="btn btn-outline">Update status</button>
          </form>

          <form class="payment-form" data-booking-id="${booking.id}">
            <label>
              Payment amount
              <input type="number" name="amount" min="0" step="1000" placeholder="UGX" required>
            </label>
            <label>
              Method
              <input type="text" name="method" placeholder="Cash, Mobile Money" required>
            </label>
            <label>
              Note
              <input type="text" name="note" placeholder="Optional">
            </label>
            <button type="submit" class="btn btn-outline">Add payment</button>
          </form>

          <form class="upload-form" data-booking-id="${booking.id}">
            <label>
              Upload gallery files
              <input type="file" name="files" multiple accept="image/*" required>
            </label>
            <button type="submit" class="btn btn-outline">Upload files</button>
          </form>
        </div>

        <div class="admin-card-footer">
          <div>
            <h4>Payments</h4>
            <p class="muted">${payments}</p>
          </div>
          <div>
            <h4>Gallery files</h4>
            <p class="muted">${gallery}</p>
          </div>
        </div>
        <div class="admin-card-danger">
          <p class="muted">Danger zone</p>
          <button class="btn btn-danger delete-client" data-client-id="${booking.client.id}" data-client-name="${booking.client.name}">
            Delete client & records
          </button>
        </div>
      </div>
    `;
  }).join("");

  container.querySelectorAll(".status-form").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const bookingId = form.dataset.bookingId;
      const status = form.querySelector("select").value;

      const response = await adminFetch(`/api/admin/bookings/${bookingId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        showStatus(result.error || "Unable to update status.", "error");
        return;
      }

      if (result.invoiceEmail) {
        if (result.invoiceEmail.status === "sent") {
          showStatus("Status updated. Invoice email sent.", "success");
        } else if (result.invoiceEmail.status === "failed") {
          showStatus(result.invoiceEmail.error || "Status updated, but invoice email failed.", "error");
        } else if (result.invoiceEmail.status === "skipped") {
          showStatus(result.invoiceEmail.error || "Status updated, but invoice email was skipped.", "error");
        } else {
          showStatus("Status updated.", "success");
        }
      } else {
        showStatus("Status updated.", "success");
      }

      await loadBookings();
    });
  });

  container.querySelectorAll(".payment-form").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const bookingId = form.dataset.bookingId;
      const amount = form.querySelector("input[name=amount]").value;
      const method = form.querySelector("input[name=method]").value;
      const note = form.querySelector("input[name=note]").value;

      const response = await adminFetch(`/api/admin/bookings/${bookingId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount, method, note })
      });

      if (!response.ok) {
        alert("Unable to add payment.");
        return;
      }

      await loadBookings();
    });
  });

  container.querySelectorAll(".upload-form").forEach((form) => {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const bookingId = form.dataset.bookingId;
      const fileInput = form.querySelector("input[name=files]");
      if (!fileInput.files.length) {
        return;
      }

      const formData = new FormData();
      Array.from(fileInput.files).forEach((file) => formData.append("files", file));

      const response = await adminFetch(`/api/admin/bookings/${bookingId}/gallery`, {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        alert(result.error || "Unable to upload files.");
        return;
      }

      await loadBookings();
    });
  });

  container.querySelectorAll(".delete-client").forEach((button) => {
    button.addEventListener("click", async () => {
      const clientId = button.dataset.clientId;
      if (!clientId || clientId === "undefined") {
        alert("Missing client id.");
        return;
      }

      const clientName = button.dataset.clientName || "this client";
      const confirmed = window.confirm(
        `Delete ${clientName} and all records? This removes bookings, payments, galleries, and message logs.`
      );
      if (!confirmed) {
        return;
      }

      const label = button.textContent;
      button.disabled = true;
      button.textContent = "Deleting...";

      try {
        const response = await adminFetch(`/api/admin/clients/${clientId}`, {
          method: "DELETE"
        });

        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          alert(result.error || "Unable to delete client.");
          button.disabled = false;
          button.textContent = label;
          return;
        }

        await loadBookings();
      } catch (error) {
        alert("Unable to delete client.");
        button.disabled = false;
        button.textContent = label;
      }
    });
  });
}

async function loadBookings() {
  const summary = document.getElementById("admin-summary");
  if (summary) {
    summary.textContent = "Loading bookings...";
  }

  const response = await adminFetch(buildBookingsUrl("/api/admin/bookings"));
  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem(tokenKey);
      showLogin();
    }
    if (summary) {
      const result = await response.json().catch(() => ({}));
      summary.textContent = result.error || "Unable to load bookings.";
    }
    return;
  }

  const data = await response.json();
  renderStats(data.bookings);
  renderBookings(data.bookings);

  if (summary) {
    const rangeLabel = (filterState.startDate || filterState.endDate)
      ? ` Event dates: ${filterState.startDate || "any"} to ${filterState.endDate || "any"}.`
      : "";
    summary.textContent = `${data.bookings.length} bookings loaded.${rangeLabel}`;
  }
}

async function handleExport() {
  const response = await adminFetch(buildBookingsUrl("/api/admin/bookings/export"));
  if (!response.ok) {
    alert("Unable to export CSV.");
    return;
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "lumen-bookings.csv";
  link.click();
  window.URL.revokeObjectURL(url);
}

function initAdmin() {
  const loginForm = document.getElementById("admin-login-form");
  const refreshButton = document.getElementById("admin-refresh");
  const exportButton = document.getElementById("admin-export");
  const logoutButton = document.getElementById("admin-logout");
  const offerCreateForm = document.getElementById("offer-create-form");
  const filterStartInput = document.getElementById("admin-filter-start");
  const filterEndInput = document.getElementById("admin-filter-end");
  const filterApplyButton = document.getElementById("admin-filter-apply");
  const filterClearButton = document.getElementById("admin-filter-clear");

  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = document.getElementById("admin-email").value.trim();
      const password = document.getElementById("admin-password").value.trim();

      if (!email || !password) {
        showStatus("Enter your admin email and password.", "error");
        return;
      }

      try {
        showStatus("Signing in...", "");
        const response = await fetch("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password })
        });

        const result = await response.json();
        if (!response.ok) {
          showStatus(result.error || "Invalid login.", "error");
          return;
        }

        localStorage.setItem(tokenKey, result.token);
        showStatus("Login successful.", "success");
        showDashboard();
        await loadOffers();
        await loadBookings();
      } catch (error) {
        showStatus("Unable to log in.", "error");
      }
    });
  }

  if (offerCreateForm) {
    offerCreateForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const payload = {
        title: offerCreateForm.querySelector("input[name=title]").value.trim(),
        description: offerCreateForm.querySelector("textarea[name=description]").value.trim(),
        price: offerCreateForm.querySelector("input[name=price]").value.trim(),
        ctaLabel: offerCreateForm.querySelector("input[name=ctaLabel]").value.trim(),
        ctaUrl: offerCreateForm.querySelector("input[name=ctaUrl]").value.trim(),
        startsAt: offerCreateForm.querySelector("input[name=startsAt]").value,
        endsAt: offerCreateForm.querySelector("input[name=endsAt]").value,
        isActive: offerCreateForm.querySelector("input[name=isActive]").checked
      };

      const response = await adminFetch("/api/admin/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        showStatus(result.error || "Unable to publish offer.", "error");
        return;
      }

      offerCreateForm.reset();
      offerCreateForm.querySelector("input[name=isActive]").checked = true;
      showStatus("Offer published.", "success");
      await loadOffers();
    });
  }

  if (refreshButton) {
    refreshButton.addEventListener("click", () => {
      loadOffers();
      loadBookings();
    });
  }

  if (exportButton) {
    exportButton.addEventListener("click", () => handleExport());
  }

  if (filterApplyButton) {
    filterApplyButton.addEventListener("click", () => {
      filterState.startDate = filterStartInput ? filterStartInput.value : "";
      filterState.endDate = filterEndInput ? filterEndInput.value : "";
      loadBookings();
    });
  }

  if (filterClearButton) {
    filterClearButton.addEventListener("click", () => {
      if (filterStartInput) {
        filterStartInput.value = "";
      }
      if (filterEndInput) {
        filterEndInput.value = "";
      }
      filterState.startDate = "";
      filterState.endDate = "";
      loadBookings();
    });
  }

  if (logoutButton) {
    logoutButton.addEventListener("click", () => {
      localStorage.removeItem(tokenKey);
      showLogin();
      window.location.reload();
    });
  }

  const existingToken = localStorage.getItem(tokenKey);
  if (existingToken) {
    showDashboard();
    loadOffers().catch(() => {});
    loadBookings().catch(() => {});
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setupImageFallbacks();
  setupReveals();
  initAdmin();
});
