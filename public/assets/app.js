const fallbackPackages = [
  {
    id: "birthday-standard-video",
    name: "Birthday Parties - Standard + Video",
    group: "Photo and Cinema",
    price: 650000,
    features: ["4 hr coverage", "100 edited photos", "5-min edited video"]
  },
  {
    id: "birthday-extended-video",
    name: "Birthday Parties - Extended + Video",
    group: "Photo and Cinema",
    price: 1000000,
    features: ["Full coverage", "200 edited photos", "10-min video", "High-quality prints"]
  },
  {
    id: "prom-glow-video",
    name: "Prom Parties - Glow + Video",
    group: "Photo and Cinema",
    price: 750000,
    features: ["Full coverage", "120 edited photos", "5-min prom reel", "Red-carpet setup"]
  },
  {
    id: "prom-star-video",
    name: "Prom Parties - Star + Video",
    group: "Photo and Cinema",
    price: 1200000,
    features: ["Full coverage", "200 edited photos", "8-min cinematic reel", "LED backdrop"]
  },
  {
    id: "corporate-lite-video",
    name: "Corporate Events - Lite + Video",
    group: "Photo and Cinema",
    price: 1500000,
    features: ["Half-day coverage", "150 edited photos", "5-min branded recap video"]
  },
  {
    id: "corporate-pro-video",
    name: "Corporate Events - Pro + Video",
    group: "Photo and Cinema",
    price: 2800000,
    features: ["Full-day coverage", "300 edited photos", "10-min keynote and interview cut"]
  },
  {
    id: "graduations-standard-video",
    name: "Graduations - Standard + Video",
    group: "Photo and Cinema",
    price: 450000,
    features: ["Full coverage", "30 edited photos", "3-min ceremony highlight video"]
  },
  {
    id: "graduations-premium-video",
    name: "Graduations - Premium + Video",
    group: "Photo and Cinema",
    price: 1200000,
    features: ["Full day coverage", "150 photos per graduate", "10-min multi-angle video"]
  },
  {
    id: "wedding-bronze-video",
    name: "Weddings - Bronze + Video",
    group: "Photo and Cinema",
    price: 3000000,
    features: ["Full day coverage", "1 photographer + 1 videographer", "300 edited photos", "10-min highlight film"]
  },
  {
    id: "wedding-silver-video",
    name: "Weddings - Silver + Video",
    group: "Photo and Cinema",
    price: 5000000,
    features: ["Full day coverage", "2 photographers + 2 videographers", "500 edited photos", "15-min wedding film", "Premium album included"]
  },
  {
    id: "wedding-gold-video",
    name: "Weddings - Gold + Video",
    group: "Photo and Cinema",
    price: 7500000,
    features: ["Full day coverage, full team", "Multi-camera cinematic video", "Luxury album", "20-min signature film"]
  },
  {
    id: "portrait-basic",
    name: "Portrait Photoshoots - Basic",
    group: "Photos Only",
    price: 150000,
    features: ["1 hr", "10 edited digitals", "1 location"]
  },
  {
    id: "portrait-premium",
    name: "Portrait Photoshoots - Premium",
    group: "Photos Only",
    price: 300000,
    features: ["2 hrs", "25 edited digitals", "2 outfits or 2 locations", "Short reel video"]
  },
  {
    id: "birthday-standard-photo",
    name: "Birthday Parties - Standard",
    group: "Photos Only",
    price: 350000,
    features: ["Full coverage (on event)", "100 edited photos", "Online digital gallery"]
  },
  {
    id: "birthday-extended-photo",
    name: "Birthday Parties - Extended",
    group: "Photos Only",
    price: 500000,
    features: ["Full coverage (on event)", "100 photos", "Highlight reel", "2 A4 portraits"]
  },
  {
    id: "prom-glow-photo",
    name: "Prom Parties - Glow",
    group: "Photos Only",
    price: 550000,
    features: ["Full day coverage", "120 edited photos", "Red-carpet setup", "Online gallery"]
  },
  {
    id: "prom-star-photo",
    name: "Prom Parties - Star",
    group: "Photos Only",
    price: 850000,
    features: ["Full day coverage", "200 photos", "Group and individual shots", "360 camera reels", "Red-carpet setup"]
  },
  {
    id: "graduations-standard-photo",
    name: "Graduations - Standard",
    group: "Photos Only",
    price: 370000,
    features: ["30 edited digitals", "Cap and gown session", "Full event coverage"]
  },
  {
    id: "graduations-premium-photo",
    name: "Graduations - Premium",
    group: "Photos Only",
    price: 730000,
    features: ["Full day coverage", "150 edited photos", "1 hr pre or post ceremony shoot", "Group prints", "2 A4 portrait frames"]
  },
  {
    id: "corporate-lite-photo",
    name: "Corporate Events - Lite",
    group: "Photos Only",
    price: 800000,
    features: ["Half-day", "150 edited photos", "Branding overlay"]
  },
  {
    id: "corporate-pro-photo",
    name: "Corporate Events - Pro",
    group: "Photos Only",
    price: 1500000,
    features: ["Full day", "300 photos", "Headshots for 10 staff", "Online gallery"]
  },
  {
    id: "wedding-bronze-photo",
    name: "Weddings - Bronze",
    group: "Photos Only",
    price: 2000000,
    features: ["Full day coverage", "1 photographer", "300 edited photos", "20 prints"]
  },
  {
    id: "wedding-silver-photo",
    name: "Weddings - Silver",
    group: "Photos Only",
    price: 3500000,
    features: ["Full day coverage", "2 photographers", "500 photos", "Album", "Engagement shoot"]
  },
  {
    id: "wedding-gold-photo",
    name: "Weddings - Gold",
    group: "Photos Only",
    price: 5000000,
    features: ["Full day coverage", "Full team", "Couple only shoots (desired location)", "Luxury album", "Drone stills"]
  }
];

let packages = [...fallbackPackages];
let pricing = {
  albumPrice: 20000,
  dronePrice: 350000,
  boardPrices: [0, 30000, 60000, 90000, 150000]
};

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

  document.querySelectorAll(".stagger").forEach((group) => {
    Array.from(group.children).forEach((child, index) => {
      child.classList.add("reveal");
      child.style.transitionDelay = `${index * 60}ms`;
      observer.observe(child);
    });
  });
}

async function fetchPackages() {
  try {
    const response = await fetch(apiUrl("/api/packages"));
    if (!response.ok) {
      throw new Error("Unable to load packages.");
    }
    const data = await response.json();
    packages = data.packages && data.packages.length ? data.packages : [...fallbackPackages];
    pricing.albumPrice = data.albumPrice || pricing.albumPrice;
    pricing.dronePrice = data.dronePrice || pricing.dronePrice;
    pricing.boardPrices = data.boardPrices || pricing.boardPrices;
    return response.ok;
  } catch (error) {
    packages = [...fallbackPackages];
    return false;
  }
}

function initBookingForm() {
  const form = document.getElementById("booking-form");
  if (!form) {
    return;
  }

  const packageSelect = document.getElementById("package");
  const albumsInput = document.getElementById("albums");
  const boardSelect = document.getElementById("board");
  const droneInput = document.getElementById("drone-stills");
  const paymentOptionSelect = document.getElementById("payment-option");
  const payButton = document.getElementById("pay-now");
  const paymentStatus = document.getElementById("payment-status");
  const summaryPayAmount = document.getElementById("summary-pay-amount");
  const confirmButton = form.querySelector("button[type=submit]");
  const paymentBox = document.getElementById("payment-box");
  const offerPriceRow = document.getElementById("offer-price-row");
  const offerPriceInput = document.getElementById("offer-price");
  const offerPriceRange = document.getElementById("offer-price-range");

  const summaryPackage = document.getElementById("summary-package");
  const summaryPackagePrice = document.getElementById("summary-package-price");
  const summaryAddons = document.getElementById("summary-addons");
  const summaryTotal = document.getElementById("summary-total");
  const summaryDepositMin = document.getElementById("summary-deposit-min");
  const summaryBalance = document.getElementById("summary-balance");
  const packageFeatures = document.getElementById("package-features");

  const emailMessage = document.getElementById("email-message");
  const portalMessage = document.getElementById("portal-message");
  const status = document.getElementById("booking-status");
  const packageLabel = packageSelect ? packageSelect.closest("label") : null;

  if (paymentBox) {
    paymentBox.hidden = true;
  }

  const offerState = {
    id: "",
    title: "",
    description: "",
    priceText: "",
    priceAmount: 0,
    minPrice: 0,
    maxPrice: 0,
    selectedPrice: 0
  };
  const paymentState = {
    status: "idle",
    amount: 0,
    option: "deposit",
    trackingId: "",
    merchantReference: ""
  };
  let paymentCurrency = "UGX";
  let paymentConfigured = false;
  let paymentProvider = "pesapal";
  let paymentPollTimer = null;
  let paymentPollCount = 0;
  const paymentPollInterval = 5000;
  const paymentPollMaxAttempts = 24;

  function setStatus(message, type) {
    status.textContent = message;
    status.classList.remove("error", "success");
    if (type) {
      status.classList.add(type);
    }
  }

  function setPaymentStatus(message, type) {
    if (!paymentStatus) {
      return;
    }
    paymentStatus.textContent = message;
    paymentStatus.classList.remove("error", "success");
    if (type) {
      paymentStatus.classList.add(type);
    }
  }

  function getPaymentOption() {
    return paymentOptionSelect && paymentOptionSelect.value === "full" ? "full" : "deposit";
  }

  function parseOfferPrice(value) {
    const normalized = String(value || "").replace(/[^0-9.]/g, "");
    if (!normalized) {
      return 0;
    }
    const amount = Number(normalized);
    if (!Number.isFinite(amount) || amount <= 0) {
      return 0;
    }
    return Math.round(amount);
  }

  function readOfferId() {
    const searchParams = new URLSearchParams(window.location.search);
    const offerFromSearch = searchParams.get("offer");
    if (offerFromSearch) {
      return offerFromSearch;
    }
    const hash = String(window.location.hash || "").replace(/^#/, "");
    if (!hash || !hash.includes("?")) {
      return "";
    }
    const query = hash.split("?")[1];
    const params = new URLSearchParams(query);
    return params.get("offer") || "";
  }

  async function fetchOffer(offerId) {
    if (!offerId) {
      return false;
    }
    try {
      const response = await fetch(apiUrl("/api/offers"));
      if (!response.ok) {
        return false;
      }
      const data = await response.json();
      const offer = (data.offers || []).find((item) => item.id === offerId);
      if (!offer) {
        return false;
      }
      const minPrice = Number(offer.price_min) || parseOfferPrice(offer.price);
      const maxPrice = Number(offer.price_max) || minPrice;
      if (!minPrice || !maxPrice) {
        return false;
      }
      offerState.id = offer.id;
      offerState.title = offer.title;
      offerState.description = offer.description || "";
      offerState.priceText = offer.price || "";
      offerState.minPrice = Math.min(minPrice, maxPrice);
      offerState.maxPrice = Math.max(minPrice, maxPrice);
      offerState.priceAmount = offerState.minPrice === offerState.maxPrice ? offerState.minPrice : 0;
      offerState.selectedPrice = offerState.priceAmount;
      return true;
    } catch (error) {
      return false;
    }
  }

  function applyOfferMode(enabled) {
    if (packageLabel) {
      packageLabel.hidden = enabled;
    }
    if (packageSelect) {
      packageSelect.required = !enabled;
      packageSelect.disabled = enabled;
    }
    if (offerPriceRow && offerPriceInput && offerPriceRange) {
      if (enabled && offerState.minPrice !== offerState.maxPrice) {
        offerPriceRow.hidden = false;
        offerPriceInput.required = true;
        offerPriceInput.min = String(offerState.minPrice);
        offerPriceInput.max = String(offerState.maxPrice);
        offerPriceInput.value = "";
        offerPriceRange.textContent = `Select a price between ${formatUGX(offerState.minPrice)} and ${formatUGX(offerState.maxPrice)}.`;
      } else {
        offerPriceRow.hidden = true;
        offerPriceInput.required = false;
        offerPriceInput.value = "";
        offerPriceRange.textContent = "";
      }
    }
  }

  function getExpectedPayment(total, minDeposit) {
    return getPaymentOption() === "full" ? total : minDeposit;
  }

  function resetPaymentState(message, type) {
    if (paymentPollTimer) {
      clearInterval(paymentPollTimer);
      paymentPollTimer = null;
    }
    paymentPollCount = 0;
    paymentState.status = "idle";
    paymentState.amount = 0;
    paymentState.option = getPaymentOption();
    paymentState.trackingId = "";
    paymentState.merchantReference = "";
    if (message) {
      setPaymentStatus(message, type || "");
    }
  }

  function updatePaymentUI(summary) {
    const expectedPayment = getExpectedPayment(summary.total, summary.minDeposit);
    if (summaryPayAmount) {
      summaryPayAmount.textContent = formatUGX(expectedPayment);
    }

    const paymentReady = Boolean(summary.pkg && expectedPayment > 0 && paymentConfigured);
    if (payButton) {
      if (paymentState.status === "verified") {
        payButton.textContent = "Payment received";
      } else if (paymentState.status === "pending") {
        payButton.textContent = "Check payment";
      } else if (paymentState.status === "processing") {
        payButton.textContent = "Processing...";
      } else {
        payButton.textContent = "Pay now";
      }
      payButton.disabled = !paymentReady || paymentState.status === "processing" || paymentState.status === "verified";
    }

    if (confirmButton) {
      confirmButton.disabled = false;
      confirmButton.title = "";
    }
  }

  async function fetchConfig() {
    try {
      const response = await fetch(apiUrl("/api/config"));
      if (!response.ok) {
        return false;
      }
      const data = await response.json();
      paymentProvider = String(data.paymentProvider || paymentProvider).trim() || paymentProvider;
      paymentCurrency = String(data.paymentCurrency || paymentCurrency).trim() || paymentCurrency;
      paymentCurrency = paymentCurrency.toUpperCase();
      paymentConfigured = Boolean(data.paymentEnabled) && paymentProvider === "pesapal";
      return true;
    } catch (error) {
      return false;
    }
  }

  async function checkPaymentStatus(summary, { silent } = {}) {
    if (!paymentState.trackingId || !paymentState.merchantReference) {
      setPaymentStatus("No payment to verify yet.", "error");
      return "failed";
    }

    const expectedAmount = getExpectedPayment(summary.total, summary.minDeposit);

    try {
      if (!silent) {
        setPaymentStatus("Checking payment status...", "");
      }

      const response = await fetch(apiUrl("/api/payments/pesapal/status"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackingId: paymentState.trackingId,
          merchantReference: paymentState.merchantReference,
          amount: expectedAmount,
          currency: paymentCurrency
        })
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        resetPaymentState(result.error || "Payment verification failed.", "error");
        updateSummary();
        return "failed";
      }

      if (result.status === "pending") {
        paymentState.status = "pending";
        paymentState.amount = expectedAmount;
        paymentState.option = getPaymentOption();
        setPaymentStatus("Payment pending. Complete payment then click Check payment.", "");
        updatePaymentUI(summary);
        return "pending";
      }

      if (result.status === "verified") {
        paymentState.status = "verified";
        paymentState.amount = expectedAmount;
        paymentState.option = getPaymentOption();
        setPaymentStatus("Payment received.", "success");
        updateSummary();
        window.alert("Payment received. You can now submit your booking.");
        return "verified";
      }

      resetPaymentState("Payment not confirmed yet.", "error");
      updateSummary();
      return "failed";
    } catch (error) {
      resetPaymentState("Unable to verify payment. Please try again.", "error");
      updateSummary();
      return "failed";
    }
  }

  function startPaymentPolling(summary) {
    if (paymentPollTimer) {
      clearInterval(paymentPollTimer);
    }
    paymentPollCount = 0;
    paymentPollTimer = setInterval(async () => {
      paymentPollCount += 1;
      const result = await checkPaymentStatus(summary, { silent: true });
      if (result === "verified" || result === "failed") {
        clearInterval(paymentPollTimer);
        paymentPollTimer = null;
        return;
      }
      if (paymentPollCount >= paymentPollMaxAttempts) {
        clearInterval(paymentPollTimer);
        paymentPollTimer = null;
        paymentState.status = "pending";
        setPaymentStatus("Payment still pending. Click Check payment after completing payment.", "");
        updatePaymentUI(summary);
      }
    }, paymentPollInterval);
  }

  async function handlePayment() {
    const summary = updateSummary();
    const paymentOption = getPaymentOption();
    const amountToPay = getExpectedPayment(summary.total, summary.minDeposit);

    if (!summary.pkg) {
      setPaymentStatus("Select a package before paying.", "error");
      return;
    }

    if (!amountToPay || amountToPay <= 0) {
      setPaymentStatus("Payment amount is not ready yet.", "error");
      return;
    }

    if (!paymentConfigured) {
      setPaymentStatus("Payment is optional and currently offline. We'll invoice after approval.", "");
      return;
    }

    if (paymentState.status === "pending" && paymentState.trackingId) {
      await checkPaymentStatus(summary);
      return;
    }

    const name = document.getElementById("client-name").value.trim();
    const phone = document.getElementById("client-phone").value.trim();
    const email = document.getElementById("client-email").value.trim();

    if (!name || !phone) {
      setPaymentStatus("Enter your name and phone number before paying.", "error");
      return;
    }

    paymentState.status = "processing";
    paymentState.amount = amountToPay;
    paymentState.option = paymentOption;
    paymentState.trackingId = "";
    paymentState.merchantReference = "";
    updatePaymentUI(summary);
    setPaymentStatus("Opening payment window...", "");

    try {
      const response = await fetch(apiUrl("/api/payments/pesapal/initialize"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountToPay,
          currency: paymentCurrency,
          description: paymentOption === "full" ? "Full payment" : "50% deposit",
          customer: {
            name,
            phone,
            email
          }
        })
      });

      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        resetPaymentState(result.error || "Unable to start payment.", "error");
        updateSummary();
        return;
      }

      paymentState.status = "pending";
      paymentState.amount = amountToPay;
      paymentState.option = paymentOption;
      paymentState.trackingId = result.trackingId;
      paymentState.merchantReference = result.merchantReference;
      updatePaymentUI(summary);
      setPaymentStatus("Complete payment in the opened window. Checking status...", "");

      const paymentWindow = window.open(result.redirectUrl, "_blank");
      if (!paymentWindow) {
        resetPaymentState("Popup blocked. Please allow popups and click Pay now again.", "error");
        updateSummary();
        return;
      }

      startPaymentPolling(summary);
    } catch (error) {
      resetPaymentState("Unable to start payment. Please try again.", "error");
      updateSummary();
    }
  }

  function populatePackages() {
    while (packageSelect.options.length > 1) {
      packageSelect.remove(1);
    }

    const groups = {};
    packages.forEach((pkg) => {
      if (!groups[pkg.group]) {
        groups[pkg.group] = [];
      }
      groups[pkg.group].push(pkg);
    });

    Object.keys(groups).forEach((group) => {
      const optgroup = document.createElement("optgroup");
      optgroup.label = group;
      groups[group].forEach((pkg) => {
        const option = document.createElement("option");
        option.value = pkg.id;
        option.textContent = `${pkg.name} - ${formatUGX(pkg.price)}`;
        optgroup.appendChild(option);
      });
      packageSelect.appendChild(optgroup);
    });
  }

  function getSelectedPackage() {
    return packages.find((pkg) => pkg.id === packageSelect.value);
  }

  function updatePackageDetails(pkg) {
    packageFeatures.innerHTML = "";
    if (offerState.id) {
      const li = document.createElement("li");
      li.textContent = offerState.description || `Offer applied: ${offerState.title}`;
      packageFeatures.appendChild(li);
      if (offerState.minPrice !== offerState.maxPrice) {
        const range = document.createElement("li");
        range.textContent = `Offer price range: ${formatUGX(offerState.minPrice)} - ${formatUGX(offerState.maxPrice)}`;
        packageFeatures.appendChild(range);
      }
      return;
    }
    if (!pkg) {
      const li = document.createElement("li");
      li.textContent = "Select a package to view details.";
      packageFeatures.appendChild(li);
      return;
    }
    pkg.features.forEach((feature) => {
      const li = document.createElement("li");
      li.textContent = feature;
      packageFeatures.appendChild(li);
    });
  }

  function updateSummary() {
    if (offerState.id && offerState.minPrice !== offerState.maxPrice && offerPriceInput) {
      const selected = Number(offerPriceInput.value) || 0;
      if (selected >= offerState.minPrice && selected <= offerState.maxPrice) {
        offerState.selectedPrice = Math.round(selected);
      } else {
        offerState.selectedPrice = 0;
      }
    }

    const offerBasePrice = offerState.id
      ? (offerState.selectedPrice || offerState.priceAmount)
      : 0;
    const pkg = offerState.id
      ? { id: offerState.id, name: offerState.title, price: offerBasePrice }
      : getSelectedPackage();
    const pkgPrice = pkg ? pkg.price : 0;

    const albums = Math.max(0, Number(albumsInput.value) || 0);
    const boardPrice = Number(boardSelect.value) || 0;
    const drone = droneInput.checked ? pricing.dronePrice : 0;

    const addonsTotal = (albums * pricing.albumPrice) + boardPrice + drone;
    const total = pkgPrice + addonsTotal;
    const minDeposit = Math.ceil(total * 0.5);
    const paymentAmount = getExpectedPayment(total, minDeposit);
    const balance = Math.max(total - paymentAmount, 0);

    summaryPackage.textContent = pkg ? pkg.name : "Select a package";
    summaryPackagePrice.textContent = formatUGX(pkgPrice);
    summaryAddons.textContent = formatUGX(addonsTotal);
    summaryTotal.textContent = formatUGX(total);
    summaryDepositMin.textContent = formatUGX(minDeposit);
    summaryBalance.textContent = formatUGX(balance);

    updatePackageDetails(pkg);
    const summary = {
      pkg,
      pkgPrice,
      addonsTotal,
      total,
      minDeposit,
      paymentAmount,
      balance,
      albums,
      boardPrice,
      drone,
      paymentOption: getPaymentOption()
    };

    if (paymentState.status !== "idle") {
      if (paymentState.amount !== paymentAmount || paymentState.option !== summary.paymentOption) {
        resetPaymentState("Payment cleared because the booking total changed.");
      }
    }

    updatePaymentUI(summary);
    return summary;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const summary = updateSummary();

    const name = document.getElementById("client-name").value.trim();
    const phone = document.getElementById("client-phone").value.trim();
    const email = document.getElementById("client-email").value.trim();
    const date = document.getElementById("event-date").value;
    const location = document.getElementById("event-location").value.trim();
    const notes = document.getElementById("client-notes").value.trim();

    if (!summary.pkg) {
      setStatus("Please select a package.", "error");
      return;
    }

    if (offerState.id && offerState.minPrice !== offerState.maxPrice && !offerState.selectedPrice) {
      setStatus(
        `Enter an offer price between ${formatUGX(offerState.minPrice)} and ${formatUGX(offerState.maxPrice)}.`,
        "error"
      );
      return;
    }

    if (!name || !phone || !email || !date || !location) {
      setStatus("Please complete the required fields, including an email address.", "error");
      return;
    }

    const paymentReady = paymentState.status === "verified"
      && paymentState.trackingId
      && paymentState.merchantReference;
    const paymentPayload = paymentReady ? {
      option: summary.paymentOption,
      trackingId: paymentState.trackingId,
      merchantReference: paymentState.merchantReference,
      amount: paymentState.amount,
      currency: paymentCurrency
    } : null;

    try {
      setStatus("Submitting your booking...", "");
      const response = await fetch(apiUrl("/api/bookings"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name,
          phone,
          email,
          date,
          location,
          packageId: offerState.id ? null : summary.pkg.id,
          offerId: offerState.id || null,
          offerPrice: offerState.selectedPrice || null,
          albums: summary.albums,
          boardPrice: summary.boardPrice,
          droneStills: droneInput.checked,
          notes,
          payment: paymentPayload
        })
      });

      const result = await response.json();
      if (!response.ok) {
        setStatus(result.error || "Unable to confirm booking.", "error");
        return;
      }

      if (emailMessage) {
        if (result.emailStatus === "sent") {
          emailMessage.textContent = "Email sent with portal login details.";
        } else if (result.emailStatus === "failed") {
          emailMessage.textContent = "Email failed. Please contact Lumen Photography for portal access.";
        } else if (result.emailStatus === "skipped") {
          emailMessage.textContent = "Email not configured. Please contact us for portal access.";
        } else {
          emailMessage.textContent = "Email queued. Please check your inbox shortly.";
        }
      }

      if (portalMessage) {
        if (result.portalPassword) {
          portalMessage.textContent = `Portal username: ${result.username} | Password: ${result.portalPassword}`;
        } else {
          portalMessage.textContent = `Portal username: ${result.username}. Password was sent to the client email.`;
        }
      }

      setStatus("Booking submitted. Check your email for login details and approval updates.", "success");
    } catch (error) {
      setStatus("Unable to submit booking. Please try again.", "error");
    }
  }

  Promise.resolve()
    .then(fetchConfig)
    .then(fetchPackages)
    .then(async (loaded) => {
      populatePackages();
      const offerId = readOfferId();
      if (offerId) {
        const offerLoaded = await fetchOffer(offerId);
        if (offerLoaded) {
          applyOfferMode(true);
          setStatus(`Offer applied: ${offerState.title}`, "success");
        } else {
          applyOfferMode(false);
          setStatus("Offer not available. Select a package instead.", "error");
        }
      } else {
        applyOfferMode(false);
      }
      updateSummary();
      if (!paymentConfigured) {
        setPaymentStatus("Payment is optional. We'll send an invoice after approval.", "");
        if (paymentBox) {
          paymentBox.hidden = true;
        }
      }
      if (!loaded) {
        setStatus("Using offline packages. Start the backend for live bookings.", "error");
      }
      [packageSelect, albumsInput, boardSelect, droneInput].forEach((el) => {
        el.addEventListener("input", updateSummary);
        el.addEventListener("change", updateSummary);
      });
      if (offerPriceInput) {
        offerPriceInput.addEventListener("input", updateSummary);
      }
      if (paymentOptionSelect) {
        paymentOptionSelect.addEventListener("change", () => {
          resetPaymentState("Payment option changed. Please pay again.");
          updateSummary();
        });
      }
      if (payButton) {
        payButton.addEventListener("click", handlePayment);
      }
      form.addEventListener("submit", handleSubmit);
    })
    .catch(() => {
      setStatus("Unable to load packages. Please refresh or contact us.", "error");
    });
}

document.addEventListener("DOMContentLoaded", () => {
  setupImageFallbacks();
  setupReveals();
  initBookingForm();
});
