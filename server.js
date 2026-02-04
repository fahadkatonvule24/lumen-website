require("dotenv").config();

const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const fetch = global.fetch || require("node-fetch");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const PDFDocument = require("pdfkit");

const pool = require("./db");
const packages = require("./data/packages");
const { sendEmail } = require("./services/email");
const { requireAdmin, requireClient } = require("./middleware/auth");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "change-me";
const PESAPAL_ENV = String(process.env.PESAPAL_ENV || "sandbox").toLowerCase();
const PESAPAL_BASE_URL = (
  String(process.env.PESAPAL_BASE_URL || "").trim()
  || (PESAPAL_ENV === "live" ? "https://pay.pesapal.com/v3" : "https://cybqa.pesapal.com/pesapalv3")
).replace(/\/$/, "");
const PESAPAL_CONSUMER_KEY = process.env.PESAPAL_CONSUMER_KEY || "";
const PESAPAL_CONSUMER_SECRET = process.env.PESAPAL_CONSUMER_SECRET || "";
const PESAPAL_IPN_ID = process.env.PESAPAL_IPN_ID || "";
const PESAPAL_CURRENCY = (process.env.PESAPAL_CURRENCY || "UGX").toUpperCase();
const PESAPAL_REDIRECT_URL = process.env.PESAPAL_REDIRECT_URL || "";
const CONTACT_PHONE = process.env.CONTACT_PHONE || "0760 191 263";
const CONTACT_EMAIL = process.env.CONTACT_EMAIL || "";

const ALBUM_PRICE = 20000;
const DRONE_PRICE = 350000;
const BOARD_PRICES = new Set([0, 30000, 60000, 90000, 150000]);
const STATUSES = new Set(["pending", "approved", "confirmed", "in_progress", "editing", "delivered", "cancelled"]);

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

const uploadRoot = path.join(__dirname, "uploads");
fs.mkdirSync(uploadRoot, { recursive: true });
app.use("/uploads", express.static(uploadRoot));
app.use(express.static(path.join(__dirname, "public")));

function normalizeText(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

function normalizeUsername(value) {
  return normalizeText(value).toLowerCase();
}

function normalizeUgPhone(value) {
  const raw = String(value || "").trim();
  if (!raw) {
    return "";
  }

  const compact = raw.replace(/[\s()-]/g, "");
  if (!compact) {
    return "";
  }

  if (compact.startsWith("+")) {
    const digits = compact.slice(1).replace(/\D/g, "");
    return digits ? `+${digits}` : "";
  }

  const digits = compact.replace(/\D/g, "");
  if (!digits) {
    return "";
  }

  if (digits.startsWith("00")) {
    return `+${digits.slice(2)}`;
  }

  if (digits.startsWith("256")) {
    return `+${digits}`;
  }

  if (digits.startsWith("0")) {
    return `+256${digits.slice(1)}`;
  }

  if (digits.length === 9) {
    return `+256${digits}`;
  }

  return digits;
}

function buildUgandaPhoneVariants(phone) {
  const normalized = String(phone || "").trim();
  if (!normalized) {
    return [];
  }

  const variants = new Set([normalized]);
  if (normalized.startsWith("+")) {
    const digits = normalized.slice(1);
    if (digits) {
      variants.add(digits);
      if (digits.startsWith("256")) {
        variants.add(`0${digits.slice(3)}`);
      }
    }
  } else if (normalized.startsWith("256")) {
    variants.add(`+${normalized}`);
    variants.add(`0${normalized.slice(3)}`);
  } else if (normalized.startsWith("0")) {
    variants.add(`+256${normalized.slice(1)}`);
  }

  return Array.from(variants);
}

function formatUGX(amount) {
  const safeAmount = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `UGX ${safeAmount.toLocaleString("en-US")}`;
}

function parsePriceRange(value) {
  const matches = String(value || "").match(/\d[\d.,]*/g);
  if (!matches || !matches.length) {
    return null;
  }
  const numbers = matches
    .map((item) => Number(item.replace(/[^\d]/g, "")))
    .filter((item) => Number.isFinite(item) && item > 0);
  if (!numbers.length) {
    return null;
  }
  const first = numbers[0];
  const second = numbers.length > 1 ? numbers[1] : numbers[0];
  return {
    min: Math.min(first, second),
    max: Math.max(first, second)
  };
}

function parsePriceAmount(value) {
  const range = parsePriceRange(value);
  if (!range) {
    return null;
  }
  return range.min === range.max ? range.min : null;
}

function resolveInvoiceImagePath(value, fallbackPath) {
  const trimmed = String(value || "").trim();
  if (trimmed) {
    return path.isAbsolute(trimmed) ? trimmed : path.join(__dirname, trimmed);
  }
  return fallbackPath;
}

function buildPortalUrl(req) {
  const host = req.get("host");
  if (!host) {
    return "";
  }
  return `${req.protocol}://${host}/portal.html`;
}

function buildContactLines() {
  const lines = [];
  if (CONTACT_PHONE) {
    lines.push(`Phone/WhatsApp: ${CONTACT_PHONE}`);
  }
  if (CONTACT_EMAIL) {
    lines.push(`Email: ${CONTACT_EMAIL}`);
  }
  return lines;
}

function buildPendingEmail({ clientName, username, password, booking, totals, portalUrl }) {
  const lines = [
    `Hi ${clientName},`,
    "",
    "Thanks for your booking request with Lumen Photography.",
    "Your request is pending approval. We will contact you to confirm availability and approve the booking.",
    "",
    "Portal login",
    `Username: ${username}`,
    `Password: ${password}`,
    portalUrl ? `Portal: ${portalUrl}` : "",
    "",
    "Booking summary",
    `Event date: ${booking.eventDate}`,
    `Location: ${booking.location}`,
    `Package: ${booking.packageName}`,
    `Total estimate: ${formatUGX(totals.total)}`,
    "",
    "How we will contact you",
    ...buildContactLines(),
    "",
    "Thank you,",
    "Lumen Photography"
  ];

  return lines.filter(Boolean).join("\n");
}

function buildInvoiceEmail({
  clientName,
  username,
  password,
  booking,
  totals,
  paidTotal,
  balanceDue,
  portalUrl,
  statusLabel
}) {
  const lines = [
    `Hi ${clientName},`,
    "",
    `Your booking has been ${statusLabel}. Please find your invoice details below.`,
    "",
    "Invoice summary",
    `Booking ID: ${booking.id}`,
    `Event date: ${booking.eventDate}`,
    `Location: ${booking.location}`,
    `Package: ${booking.packageName}`,
    `Total: ${formatUGX(totals.total)}`,
    `Deposit option (50%): ${formatUGX(totals.minDeposit)}`,
    `Paid to date: ${formatUGX(paidTotal)}`,
    `Balance due now (50%): ${formatUGX(balanceDue)}`,
    "",
    "Portal login",
    `Username: ${username}`,
    `Password: ${password}`,
    portalUrl ? `Portal: ${portalUrl}` : "",
    "",
    "Payment instructions",
    "Please reply to this email or contact us to arrange payment. We will confirm once payment is received.",
    ...buildContactLines(),
    "",
    "Thank you,",
    "Lumen Photography"
  ];

  return lines.filter(Boolean).join("\n");
}

function buildInvoicePdfBuffer({
  clientName,
  username,
  password,
  booking,
  totals,
  paidTotal,
  balanceDue,
  portalUrl,
  statusLabel
}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const margin = doc.page.margins.left;
    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const contentWidth = pageWidth - (margin * 2);
    const headerMaxHeight = 90;
    const footerMaxHeight = 70;
    const defaultInvoiceImage = path.join(__dirname, "public", "assets", "invoice-banner.png");
    const headerImagePath = resolveInvoiceImagePath(process.env.INVOICE_HEADER_IMAGE, defaultInvoiceImage);
    const footerImagePath = resolveInvoiceImagePath(process.env.INVOICE_FOOTER_IMAGE, headerImagePath);
    const headerAvailable = headerImagePath && fs.existsSync(headerImagePath);
    const footerAvailable = footerImagePath && fs.existsSync(footerImagePath);
    const footerReserved = footerAvailable ? footerMaxHeight + 10 : 0;
    const contentBottom = pageHeight - margin - footerReserved;

    const drawDivider = (yPos) => {
      doc.save();
      doc.strokeColor("#e2e2e2").lineWidth(1);
      doc.moveTo(margin, yPos).lineTo(margin + contentWidth, yPos).stroke();
      doc.restore();
    };

    const drawSectionTitle = (label, x, yPos, width) => {
      doc.fillColor("#7a7a7a").font("Helvetica-Bold").fontSize(9);
      doc.text(label, x, yPos, { width });
      return yPos + 14;
    };

    const drawKeyValue = (label, value, x, yPos, width, emphasize) => {
      doc.fillColor("#6b6b6b").font("Helvetica").fontSize(9);
      doc.text(label, x, yPos, { width });
      doc.fillColor("#111111").font(emphasize ? "Helvetica-Bold" : "Helvetica").fontSize(emphasize ? 12 : 11);
      doc.text(value, x, yPos + 11, { width });
      return yPos + (emphasize ? 30 : 26);
    };

    let y = margin;

    if (headerAvailable) {
      doc.image(headerImagePath, margin, y, {
        fit: [contentWidth, headerMaxHeight],
        align: "center",
        valign: "center"
      });
      y += headerMaxHeight + 12;
    }

    doc.fillColor("#111111").font("Helvetica-Bold").fontSize(18);
    doc.text("Invoice", margin, y, { width: contentWidth, align: "center" });
    y += 24;
    doc.fillColor("#666666").font("Helvetica").fontSize(11);
    doc.text(`Status: ${String(statusLabel || "").toUpperCase()}`, margin, y, { width: contentWidth, align: "center" });
    y += 14;

    drawDivider(y);
    y += 16;

    const colGap = 24;
    const colWidth = (contentWidth - colGap) / 2;
    const leftX = margin;
    const rightX = margin + colWidth + colGap;
    let leftY = y;
    let rightY = y;

    leftY = drawSectionTitle("CLIENT", leftX, leftY, colWidth);
    leftY = drawKeyValue("Name", clientName, leftX, leftY, colWidth, true);
    leftY += 6;
    leftY = drawSectionTitle("BOOKING DETAILS", leftX, leftY, colWidth);
    leftY = drawKeyValue("Booking ID", booking.id, leftX, leftY, colWidth);
    leftY = drawKeyValue("Event date", booking.eventDate, leftX, leftY, colWidth);
    leftY = drawKeyValue("Location", booking.location, leftX, leftY, colWidth);
    leftY = drawKeyValue("Package", booking.packageName, leftX, leftY, colWidth);

    rightY = drawSectionTitle("INVOICE SUMMARY", rightX, rightY, colWidth);
    rightY = drawKeyValue("Total", formatUGX(totals.total), rightX, rightY, colWidth);
    rightY = drawKeyValue("Deposit option (50%)", formatUGX(totals.minDeposit), rightX, rightY, colWidth);
    rightY = drawKeyValue("Paid to date", formatUGX(paidTotal), rightX, rightY, colWidth);
    rightY = drawKeyValue("Balance due now (50%)", formatUGX(balanceDue), rightX, rightY, colWidth, true);

    y = Math.max(leftY, rightY) + 10;
    if (y > contentBottom - 220) {
      doc.addPage();
      y = margin;
    }

    drawDivider(y);
    y += 16;

    const portalLines = [
      `Username: ${username}`,
      `Password: ${password}`,
      portalUrl ? `Portal: ${portalUrl}` : null
    ].filter(Boolean);
    const portalText = portalLines.join("\n");
    const boxPadding = 12;
    const portalTextHeight = doc.heightOfString(portalText, { width: contentWidth - (boxPadding * 2) });
    const portalBoxHeight = boxPadding + 14 + portalTextHeight + boxPadding;

    doc.save();
    doc.fillColor("#f6f6f6").strokeColor("#dddddd");
    doc.rect(margin, y, contentWidth, portalBoxHeight).fillAndStroke();
    doc.restore();

    doc.fillColor("#7a7a7a").font("Helvetica-Bold").fontSize(9);
    doc.text("PORTAL LOGIN", margin + boxPadding, y + boxPadding, { width: contentWidth - (boxPadding * 2) });
    doc.fillColor("#111111").font("Helvetica").fontSize(11);
    doc.text(portalText, margin + boxPadding, y + boxPadding + 14, {
      width: contentWidth - (boxPadding * 2)
    });
    y += portalBoxHeight + 14;

    doc.fillColor("#7a7a7a").font("Helvetica-Bold").fontSize(9);
    doc.text("PAYMENT INSTRUCTIONS", margin, y, { width: contentWidth });
    y += 14;

    doc.fillColor("#111111").font("Helvetica").fontSize(11);
    doc.text(
      "Please reply to this email or contact us to arrange payment. We will confirm once payment is received.",
      margin,
      y,
      { width: contentWidth }
    );
    y = doc.y + 8;

    const contactLines = buildContactLines();
    contactLines.forEach((line) => {
      doc.fillColor("#444444").font("Helvetica").fontSize(10);
      doc.text(line, margin, y, { width: contentWidth });
      y = doc.y;
    });

    y += 10;
    doc.fillColor("#111111").font("Helvetica").fontSize(11);
    doc.text("Thank you,", margin, y);
    doc.text("Lumen Photography");

    if (footerAvailable) {
      const footerY = pageHeight - margin - footerMaxHeight;
      doc.image(footerImagePath, margin, footerY, {
        fit: [contentWidth, footerMaxHeight],
        align: "center",
        valign: "center"
      });
    }

    doc.end();
  });
}

function generatePassword(length) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(length);
  const result = [];
  for (let i = 0; i < length; i += 1) {
    result.push(chars[bytes[i] % chars.length]);
  }
  return result.join("");
}

async function ensureDefaultAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    return;
  }

  const existing = await pool.query("SELECT id FROM admins WHERE email = $1", [email]);
  if (existing.rows.length) {
    return;
  }

  const hash = await bcrypt.hash(password, 10);
  await pool.query("INSERT INTO admins (email, password_hash) VALUES ($1, $2)", [email, hash]);
}

function getPackageById(id) {
  return packages.find((pkg) => pkg.id === id);
}

function calculateTotals(pkg, albums, boardPrice, droneStills) {
  const addonsTotal = (albums * ALBUM_PRICE) + boardPrice + (droneStills ? DRONE_PRICE : 0);
  const total = pkg.price + addonsTotal;
  const minDeposit = Math.ceil(total * 0.5);
  return { addonsTotal, total, minDeposit };
}

function isConfiguredValue(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) {
    return false;
  }
  const lower = trimmed.toLowerCase();
  if (lower.includes("your-") || lower.includes("replace-with") || lower.includes("change-me")) {
    return false;
  }
  return true;
}

function isPesapalConfigured() {
  return isConfiguredValue(PESAPAL_CONSUMER_KEY)
    && isConfiguredValue(PESAPAL_CONSUMER_SECRET)
    && isConfiguredValue(PESAPAL_IPN_ID);
}

function splitName(value) {
  const parts = normalizeText(value).split(" ").filter(Boolean);
  if (!parts.length) {
    return { firstName: "Client", lastName: "Customer" };
  }
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: "Customer" };
  }
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

async function getPesapalToken() {
  const url = `${PESAPAL_BASE_URL}/api/Auth/RequestToken`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      consumer_key: PESAPAL_CONSUMER_KEY,
      consumer_secret: PESAPAL_CONSUMER_SECRET
    })
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.token) {
    const message = payload.message || "Unable to authenticate with Pesapal.";
    throw new Error(message);
  }

  return payload.token;
}

async function pesapalRequest(method, path, body) {
  const token = await getPesapalToken();
  const url = `${PESAPAL_BASE_URL}${path}`;
  const options = {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    }
  };
  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.message || "Pesapal request failed.";
    throw new Error(message);
  }
  return payload;
}

async function createPesapalOrder({
  amount,
  currency,
  description,
  callbackUrl,
  customer
}) {
  if (!isPesapalConfigured()) {
    return { ok: false, error: "Payment provider is not configured." };
  }

  const merchantReference = `lumen-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const { firstName, lastName } = splitName(customer.name || "");
  const billingEmail = normalizeText(customer.email || "noemail@lumen.local");
  const billingPhone = normalizeText(customer.phone || "");

  const payload = {
    id: merchantReference,
    currency,
    amount,
    description,
    callback_url: callbackUrl,
    notification_id: PESAPAL_IPN_ID,
    billing_address: {
      email_address: billingEmail,
      phone_number: billingPhone,
      first_name: firstName,
      last_name: lastName
    }
  };

  try {
    const response = await pesapalRequest("POST", "/api/Transactions/SubmitOrderRequest", payload);
    return {
      ok: true,
      redirectUrl: response.redirect_url,
      trackingId: response.order_tracking_id,
      merchantReference: response.merchant_reference || merchantReference
    };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

function normalizePaymentStatus(status) {
  return String(status || "").trim().toUpperCase();
}

async function verifyPesapalPayment({
  trackingId,
  expectedAmount,
  expectedCurrency,
  expectedMerchantReference
}) {
  if (!isPesapalConfigured()) {
    return { ok: false, error: "Payment provider is not configured." };
  }

  if (!trackingId) {
    return { ok: false, error: "Missing payment reference." };
  }

  let payload;
  try {
    payload = await pesapalRequest(
      "GET",
      `/api/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(trackingId)}`
    );
  } catch (error) {
    return { ok: false, error: error.message };
  }

  const amount = Number(payload.amount);
  const currency = normalizePaymentStatus(payload.currency);
  const status = normalizePaymentStatus(payload.payment_status_description || payload.status);
  const merchantReference = payload.merchant_reference || payload.merchantReference || "";

  if (expectedCurrency && currency && currency !== normalizePaymentStatus(expectedCurrency)) {
    return { ok: false, status, error: "Payment currency does not match." };
  }

  if (expectedAmount && Number.isFinite(amount) && Math.round(amount) !== Math.round(expectedAmount)) {
    return { ok: false, status, error: "Payment amount does not match the required total." };
  }

  if (expectedMerchantReference && merchantReference && merchantReference !== expectedMerchantReference) {
    return { ok: false, status, error: "Payment reference does not match." };
  }

  if (["COMPLETED", "SUCCESS", "SUCCESSFUL"].includes(status)) {
    return { ok: true, status, data: payload };
  }

  if (["PENDING", "PROCESSING"].includes(status)) {
    return { ok: false, pending: true, status, error: "Payment is pending." };
  }

  return { ok: false, status, error: "Payment was not completed." };
}

async function upsertClient({ name, phone, email }) {
  const phoneVariants = buildUgandaPhoneVariants(phone);
  const existing = phoneVariants.length
    ? await pool.query("SELECT * FROM clients WHERE phone = ANY($1)", [phoneVariants])
    : { rows: [] };
  const password = generatePassword(8);
  const passwordHash = await bcrypt.hash(password, 10);

  if (existing.rows.length) {
    const client = existing.rows[0];
    await pool.query(
      "UPDATE clients SET display_name = $1, email = $2, password_hash = $3, phone = $4, portal_password = $5 WHERE id = $6",
      [name, email || null, passwordHash, phone, password, client.id]
    );
    return { clientId: client.id, username: client.username, displayName: name, password };
  }

  let baseUsername = normalizeText(name);
  let username = baseUsername;
  let usernameKey = normalizeUsername(username);
  let counter = 1;

  while (true) {
    const check = await pool.query("SELECT 1 FROM clients WHERE username_key = $1", [usernameKey]);
    if (!check.rows.length) {
      break;
    }
    counter += 1;
    username = `${baseUsername} ${counter}`;
    usernameKey = normalizeUsername(username);
  }

  const insert = await pool.query(
    "INSERT INTO clients (username, username_key, display_name, phone, email, password_hash, portal_password) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
    [username, usernameKey, name, phone, email || null, passwordHash, password]
  );

  return { clientId: insert.rows[0].id, username, displayName: name, password };
}

function createCsv(rows) {
  const header = [
    "booking_id",
    "client_name",
    "username",
    "phone",
    "email",
    "event_date",
    "package_name",
    "total",
    "deposit_paid",
    "paid_total",
    "balance",
    "status",
    "created_at"
  ];

  const escapeValue = (value) => {
    const safe = value === null || value === undefined ? "" : String(value);
    if (safe.includes("\"") || safe.includes(",") || safe.includes("\n")) {
      return `"${safe.replace(/\"/g, "\"\"")}"`;
    }
    return safe;
  };

  const lines = [header.join(",")];
  rows.forEach((row) => {
    lines.push(header.map((key) => escapeValue(row[key])).join(","));
  });
  return lines.join("\n");
}

function readDateFilter(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) {
    return "";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function parseOptionalDate(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) {
    return { value: null };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return { error: "Invalid date format." };
  }
  return { value: trimmed };
}

function parseOptionalBoolean(value, defaultValue = null) {
  if (value === true || value === "true" || value === 1 || value === "1") {
    return true;
  }
  if (value === false || value === "false" || value === 0 || value === "0") {
    return false;
  }
  return defaultValue;
}

async function expireOffersIfNeeded() {
  try {
    await pool.query(
      `UPDATE offers
       SET is_active = false, updated_at = now()
       WHERE is_active = true
         AND ends_at IS NOT NULL
         AND ends_at < CURRENT_DATE`
    );
  } catch (error) {
    console.error("Unable to auto-expire offers:", error);
  }
}

function buildBookingDateFilter(query) {
  const startDate = readDateFilter(query.startDate);
  if (startDate === null) {
    return { error: "Invalid start date." };
  }

  const endDate = readDateFilter(query.endDate);
  if (endDate === null) {
    return { error: "Invalid end date." };
  }

  if (startDate && endDate && startDate > endDate) {
    return { error: "Start date must be before end date." };
  }

  const filters = [];
  const values = [];

  if (startDate) {
    values.push(startDate);
    filters.push(`b.event_date >= $${values.length}::date`);
  }

  if (endDate) {
    values.push(endDate);
    filters.push(`b.event_date <= $${values.length}::date`);
  }

  return {
    clause: filters.length ? `WHERE ${filters.join(" AND ")}` : "",
    values,
    startDate,
    endDate
  };
}

async function removeUploadDir(dir) {
  try {
    if (fs.promises.rm) {
      await fs.promises.rm(dir, { recursive: true, force: true });
      return;
    }
    await fs.promises.rmdir(dir, { recursive: true });
  } catch (error) {
    if (error && error.code !== "ENOENT") {
      console.error("Unable to remove upload directory:", dir, error);
    }
  }
}

async function removeBookingUploads(bookingIds) {
  if (!bookingIds.length) {
    return;
  }
  await Promise.all(
    bookingIds.map((bookingId) => removeUploadDir(path.join(uploadRoot, bookingId)))
  );
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const bookingId = req.params.id;
    const dir = path.join(uploadRoot, bookingId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    const unique = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    cb(null, `${unique}-${safeName}`);
  }
});

const uploadMaxMb = Math.max(1, Number(process.env.UPLOAD_MAX_MB || 50));
const upload = multer({
  storage,
  limits: { fileSize: uploadMaxMb * 1024 * 1024 }
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/config", (req, res) => {
  res.json({
    paymentProvider: "pesapal",
    paymentCurrency: PESAPAL_CURRENCY,
    paymentEnabled: isPesapalConfigured()
  });
});

app.get("/api/packages", (req, res) => {
  res.json({ packages, albumPrice: ALBUM_PRICE, dronePrice: DRONE_PRICE, boardPrices: Array.from(BOARD_PRICES) });
});

app.get("/api/offers", async (req, res) => {
  try {
    await expireOffersIfNeeded();
    const result = await pool.query(
      `SELECT id, title, description, price, cta_label, cta_url, starts_at, ends_at
       FROM offers
       WHERE is_active = true
         AND (starts_at IS NULL OR starts_at <= CURRENT_DATE)
         AND (ends_at IS NULL OR ends_at >= CURRENT_DATE)
       ORDER BY created_at DESC`
    );
    const offers = result.rows.map((offer) => {
      const range = parsePriceRange(offer.price);
      return {
        ...offer,
        price_amount: range && range.min === range.max ? range.min : null,
        price_min: range ? range.min : null,
        price_max: range ? range.max : null
      };
    });
    return res.json({ offers });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to load offers." });
  }
});

app.post("/api/payments/pesapal/initialize", async (req, res) => {
  try {
    const amount = Number(req.body.amount) || 0;
    const currency = normalizeText(req.body.currency || PESAPAL_CURRENCY).toUpperCase();
    const description = normalizeText(req.body.description || "Lumen Photography booking");
    const customer = req.body.customer || {};
    const customerName = normalizeText(customer.name);
    const customerPhone = normalizeText(customer.phone);
    const customerEmail = normalizeText(customer.email);

    if (amount <= 0) {
      return res.status(400).json({ error: "Invalid payment amount." });
    }

    if (currency !== PESAPAL_CURRENCY) {
      return res.status(400).json({ error: "Unsupported payment currency." });
    }

    if (!customerName || !customerPhone) {
      return res.status(400).json({ error: "Customer details are required." });
    }

    const callbackUrl = PESAPAL_REDIRECT_URL
      || `${req.protocol}://${req.get("host")}/payment-return.html`;

    const created = await createPesapalOrder({
      amount,
      currency,
      description,
      callbackUrl,
      customer: {
        name: customerName,
        phone: customerPhone,
        email: customerEmail
      }
    });

    if (!created.ok) {
      return res.status(400).json({ error: created.error });
    }

    return res.json({
      redirectUrl: created.redirectUrl,
      trackingId: created.trackingId,
      merchantReference: created.merchantReference
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to start payment." });
  }
});

app.post("/api/payments/pesapal/status", async (req, res) => {
  try {
    const trackingId = String(req.body.trackingId || "").trim();
    const merchantReference = String(req.body.merchantReference || "").trim();
    const amount = Number(req.body.amount) || 0;
    const currency = normalizeText(req.body.currency || PESAPAL_CURRENCY).toUpperCase();

    if (!trackingId || !merchantReference || amount <= 0) {
      return res.status(400).json({ error: "Missing payment details." });
    }

    if (currency !== PESAPAL_CURRENCY) {
      return res.status(400).json({ error: "Unsupported payment currency." });
    }

    const verification = await verifyPesapalPayment({
      trackingId,
      expectedAmount: amount,
      expectedCurrency: currency,
      expectedMerchantReference: merchantReference
    });

    if (verification.ok) {
      return res.json({ status: "verified", paymentStatus: verification.status });
    }

    if (verification.pending) {
      return res.json({ status: "pending", paymentStatus: verification.status });
    }

    return res.status(400).json({ error: verification.error, status: verification.status });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to verify payment." });
  }
});

app.post("/api/bookings", async (req, res) => {
  try {
    const name = normalizeText(req.body.name);
    const phone = normalizeUgPhone(req.body.phone);
    const email = normalizeText(req.body.email);
    const date = req.body.date;
    const location = normalizeText(req.body.location);
    const packageId = req.body.packageId;
    const offerId = normalizeText(req.body.offerId);
    const offerPriceInput = Number(req.body.offerPrice) || 0;
    const albums = Math.max(0, Number(req.body.albums) || 0);
    const boardPrice = Number(req.body.boardPrice) || 0;
    const droneStills = req.body.droneStills === true
      || req.body.droneStills === "true"
      || req.body.droneStills === 1
      || req.body.droneStills === "1";
    const payment = req.body.payment || {};
    const paymentOption = normalizeText(payment.option).toLowerCase();
    const paymentTrackingId = String(payment.trackingId || "").trim();
    const paymentMerchantReference = String(payment.merchantReference || "").trim();
    const paymentAmount = Number(payment.amount) || 0;
    const paymentCurrency = normalizeText(payment.currency || PESAPAL_CURRENCY).toUpperCase();
    const notes = normalizeText(req.body.notes);

    if (!name || !phone || !date || !location || (!packageId && !offerId)) {
      return res.status(400).json({ error: "Missing required booking details." });
    }

    if (!email) {
      return res.status(400).json({ error: "Email is required to send booking updates." });
    }

    if (!BOARD_PRICES.has(boardPrice)) {
      return res.status(400).json({ error: "Invalid board price selected." });
    }

    let pkg = null;
    if (offerId) {
      const offerResult = await pool.query(
        `SELECT id, title, price
         FROM offers
         WHERE id = $1
           AND is_active = true
           AND (starts_at IS NULL OR starts_at <= CURRENT_DATE)
           AND (ends_at IS NULL OR ends_at >= CURRENT_DATE)`,
        [offerId]
      );
      if (!offerResult.rows.length) {
        return res.status(400).json({ error: "Offer not available." });
      }
      const offer = offerResult.rows[0];
      const range = parsePriceRange(offer.price);
      if (!range) {
        return res.status(400).json({ error: "Offer price is not available for booking." });
      }
      let offerPrice = range.min;
      if (range.min !== range.max) {
        if (!offerPriceInput) {
          return res.status(400).json({ error: "Offer price is required." });
        }
        if (offerPriceInput < range.min || offerPriceInput > range.max) {
          return res.status(400).json({
            error: `Offer price must be between ${formatUGX(range.min)} and ${formatUGX(range.max)}.`
          });
        }
        offerPrice = Math.round(offerPriceInput);
      }
      pkg = { id: offer.id, name: offer.title, price: offerPrice };
    } else {
      pkg = getPackageById(packageId);
      if (!pkg) {
        return res.status(400).json({ error: "Invalid package selection." });
      }
    }

    const totals = calculateTotals(pkg, albums, boardPrice, droneStills);
    const paymentProvided = Boolean(
      paymentOption || paymentTrackingId || paymentMerchantReference || paymentAmount
    );
    let depositPaid = 0;
    let paymentNote = "";

    if (paymentProvided) {
      if (!paymentOption || !paymentTrackingId || !paymentMerchantReference || paymentAmount <= 0) {
        return res.status(400).json({ error: "Incomplete payment details provided." });
      }

      if (paymentOption !== "deposit" && paymentOption !== "full") {
        return res.status(400).json({ error: "Invalid payment option." });
      }

      if (paymentCurrency !== PESAPAL_CURRENCY) {
        return res.status(400).json({ error: "Unsupported payment currency." });
      }

      const expectedAmount = paymentOption === "full" ? totals.total : totals.minDeposit;
      if (paymentAmount !== expectedAmount) {
        return res.status(400).json({
          error: "Payment amount must match the 50% deposit or full total."
        });
      }

      const verification = await verifyPesapalPayment({
        trackingId: paymentTrackingId,
        expectedAmount,
        expectedCurrency: paymentCurrency,
        expectedMerchantReference: paymentMerchantReference
      });

      if (!verification.ok) {
        return res.status(400).json({ error: verification.error });
      }

      depositPaid = expectedAmount;
      if (depositPaid < totals.minDeposit) {
        return res.status(400).json({ error: `Deposit must be at least ${formatUGX(totals.minDeposit)}.` });
      }

      paymentNote = `Pesapal ${paymentOption} payment (tracking: ${paymentTrackingId})`;
    }

    const clientInfo = await upsertClient({ name, phone, email });

    const client = await pool.connect();
    let bookingRow;
    try {
      await client.query("BEGIN");
      const bookingInsert = await client.query(
        "INSERT INTO bookings (client_id, event_date, location, package_id, package_name, package_price, albums, board_price, drone_stills, addons_total, total, deposit_paid, notes) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *",
        [
          clientInfo.clientId,
          date,
          location,
          pkg.id,
          pkg.name,
          pkg.price,
          albums,
          boardPrice,
          droneStills,
          totals.addonsTotal,
          totals.total,
          depositPaid,
          notes || null
        ]
      );

      bookingRow = bookingInsert.rows[0];

      if (paymentProvided) {
        await client.query(
          "INSERT INTO payments (booking_id, amount, method, note) VALUES ($1, $2, $3, $4)",
          [
            bookingRow.id,
            depositPaid,
            "pesapal",
            paymentNote
          ]
        );
      }

      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    const portalUrl = buildPortalUrl(req);
    const emailText = buildPendingEmail({
      clientName: clientInfo.displayName,
      username: clientInfo.username,
      password: clientInfo.password,
      booking: {
        id: bookingRow.id,
        eventDate: bookingRow.event_date,
        location: bookingRow.location,
        packageName: bookingRow.package_name
      },
      totals,
      portalUrl
    });
    const emailResult = await sendEmail({
      to: email,
      subject: "Lumen Photography booking request received",
      text: emailText
    });

    await pool.query(
      "INSERT INTO message_logs (booking_id, channel, to_number, message, status, provider_message_id, error) VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [
        bookingRow.id,
        "email",
        email,
        emailText,
        emailResult.status,
        emailResult.messageId || null,
        emailResult.error || null
      ]
    );

    const response = {
      bookingId: bookingRow.id,
      username: clientInfo.username,
      emailStatus: emailResult.status,
      total: totals.total,
      minDeposit: totals.minDeposit,
      balance: Math.max(totals.total - depositPaid, 0)
    };

    if (emailResult.error) {
      response.emailError = emailResult.error;
    }

    if (process.env.RETURN_PORTAL_PASSWORD === "true") {
      response.portalPassword = clientInfo.password;
    }

    return res.json(response);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to create booking." });
  }
});

app.post("/api/portal/login", async (req, res) => {
  try {
    const usernameInput = normalizeText(req.body.username);
    const password = String(req.body.password || "");
    if (!usernameInput || !password) {
      return res.status(400).json({ error: "Username and password are required." });
    }

    const usernameKey = normalizeUsername(usernameInput);
    const result = await pool.query("SELECT * FROM clients WHERE username_key = $1", [usernameKey]);
    if (!result.rows.length) {
      return res.status(401).json({ error: "Invalid login." });
    }

    const clientRow = result.rows[0];
    const isMatch = await bcrypt.compare(password, clientRow.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid login." });
    }

    const token = jwt.sign(
      { role: "client", clientId: clientRow.id, name: clientRow.display_name },
      JWT_SECRET,
      { expiresIn: "14d" }
    );

    return res.json({ token, client: { name: clientRow.display_name, username: clientRow.username } });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to log in." });
  }
});

app.get("/api/portal/me", requireClient, async (req, res) => {
  try {
    const clientId = req.client.clientId;
    const bookingResult = await pool.query(
      "SELECT b.*, c.username, c.display_name, c.phone, c.email, COALESCE(SUM(p.amount), 0) AS paid_total FROM bookings b JOIN clients c ON b.client_id = c.id LEFT JOIN payments p ON p.booking_id = b.id WHERE c.id = $1 GROUP BY b.id, c.id ORDER BY b.created_at DESC LIMIT 1",
      [clientId]
    );

    if (!bookingResult.rows.length) {
      return res.status(404).json({ error: "No booking found." });
    }

    const booking = bookingResult.rows[0];
    const galleryResult = await pool.query(
      "SELECT id, file_url, original_name FROM gallery_files WHERE booking_id = $1 ORDER BY uploaded_at ASC",
      [booking.id]
    );

    const total = Number(booking.total);
    const paidTotal = Number(booking.paid_total);
    const depositPaid = paidTotal;

    return res.json({
      client: {
        name: booking.display_name,
        username: booking.username,
        phone: booking.phone,
        email: booking.email
      },
      booking: {
        id: booking.id,
        status: booking.status,
        eventDate: booking.event_date,
        location: booking.location,
        packageName: booking.package_name,
        total,
        depositPaid,
        paidTotal,
        balance: Math.max(total - paidTotal, 0)
      },
      gallery: galleryResult.rows
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to load booking." });
  }
});

app.post("/api/admin/login", async (req, res) => {
  try {
    const email = normalizeText(req.body.email).toLowerCase();
    const password = String(req.body.password || "");
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const result = await pool.query("SELECT * FROM admins WHERE email = $1", [email]);
    if (!result.rows.length) {
      return res.status(401).json({ error: "Invalid login." });
    }

    const admin = result.rows[0];
    const isMatch = await bcrypt.compare(password, admin.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid login." });
    }

    const token = jwt.sign(
      { role: "admin", adminId: admin.id, email: admin.email },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.json({ token, admin: { email: admin.email } });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to log in." });
  }
});

app.get("/api/admin/offers", requireAdmin, async (req, res) => {
  try {
    await expireOffersIfNeeded();
    const result = await pool.query(
      `SELECT id, title, description, price, cta_label, cta_url, is_active, starts_at, ends_at, created_at, updated_at
       FROM offers
       ORDER BY created_at DESC`
    );
    return res.json({ offers: result.rows });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to load offers." });
  }
});

app.post("/api/admin/offers", requireAdmin, async (req, res) => {
  try {
    const title = normalizeText(req.body.title);
    if (!title) {
      return res.status(400).json({ error: "Offer title is required." });
    }

    const description = normalizeText(req.body.description) || null;
    const price = normalizeText(req.body.price) || null;
    const ctaLabel = normalizeText(req.body.ctaLabel) || null;
    const ctaUrl = normalizeText(req.body.ctaUrl) || null;
    const isActive = parseOptionalBoolean(req.body.isActive, true);

    const startParsed = parseOptionalDate(req.body.startsAt);
    if (startParsed.error) {
      return res.status(400).json({ error: startParsed.error });
    }
    const endParsed = parseOptionalDate(req.body.endsAt);
    if (endParsed.error) {
      return res.status(400).json({ error: endParsed.error });
    }
    if (startParsed.value && endParsed.value && startParsed.value > endParsed.value) {
      return res.status(400).json({ error: "Start date must be before end date." });
    }

    const result = await pool.query(
      `INSERT INTO offers (title, description, price, cta_label, cta_url, is_active, starts_at, ends_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, title, description, price, cta_label, cta_url, is_active, starts_at, ends_at, created_at, updated_at`,
      [
        title,
        description,
        price,
        ctaLabel,
        ctaUrl,
        isActive,
        startParsed.value,
        endParsed.value
      ]
    );

    return res.json({ offer: result.rows[0] });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to create offer." });
  }
});

app.patch("/api/admin/offers/:id", requireAdmin, async (req, res) => {
  try {
    const fields = [];
    const values = [];

    const hasProp = (key) => Object.prototype.hasOwnProperty.call(req.body, key);
    const pushField = (column, value) => {
      values.push(value);
      fields.push(`${column} = $${values.length}`);
    };

    if (hasProp("title")) {
      const title = normalizeText(req.body.title);
      if (!title) {
        return res.status(400).json({ error: "Offer title is required." });
      }
      pushField("title", title);
    }

    if (hasProp("description")) {
      const description = normalizeText(req.body.description) || null;
      pushField("description", description);
    }

    if (hasProp("price")) {
      const price = normalizeText(req.body.price) || null;
      pushField("price", price);
    }

    if (hasProp("ctaLabel")) {
      const ctaLabel = normalizeText(req.body.ctaLabel) || null;
      pushField("cta_label", ctaLabel);
    }

    if (hasProp("ctaUrl")) {
      const ctaUrl = normalizeText(req.body.ctaUrl) || null;
      pushField("cta_url", ctaUrl);
    }

    if (hasProp("isActive")) {
      const isActive = parseOptionalBoolean(req.body.isActive, null);
      if (isActive === null) {
        return res.status(400).json({ error: "Invalid active flag." });
      }
      pushField("is_active", isActive);
    }

    if (hasProp("startsAt")) {
      const startParsed = parseOptionalDate(req.body.startsAt);
      if (startParsed.error) {
        return res.status(400).json({ error: startParsed.error });
      }
      pushField("starts_at", startParsed.value);
    }

    if (hasProp("endsAt")) {
      const endParsed = parseOptionalDate(req.body.endsAt);
      if (endParsed.error) {
        return res.status(400).json({ error: endParsed.error });
      }
      pushField("ends_at", endParsed.value);
    }

    if (!fields.length) {
      return res.status(400).json({ error: "No updates provided." });
    }

    const result = await pool.query(
      `UPDATE offers
       SET ${fields.join(", ")}, updated_at = now()
       WHERE id = $${values.length + 1}
       RETURNING id, title, description, price, cta_label, cta_url, is_active, starts_at, ends_at, created_at, updated_at`,
      [...values, req.params.id]
    );

    if (!result.rows.length) {
      return res.status(404).json({ error: "Offer not found." });
    }

    return res.json({ offer: result.rows[0] });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to update offer." });
  }
});

app.delete("/api/admin/offers/:id", requireAdmin, async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM offers WHERE id = $1 RETURNING id",
      [req.params.id]
    );
    if (!result.rows.length) {
      return res.status(404).json({ error: "Offer not found." });
    }
    return res.json({ deletedOfferId: result.rows[0].id });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to delete offer." });
  }
});

app.get("/api/admin/bookings", requireAdmin, async (req, res) => {
  try {
    const filter = buildBookingDateFilter(req.query);
    if (filter.error) {
      return res.status(400).json({ error: filter.error });
    }

    const bookingsResult = await pool.query(
      `SELECT b.*, c.id AS client_id, c.display_name, c.username, c.phone, c.email
       FROM bookings b
       JOIN clients c ON b.client_id = c.id
       ${filter.clause}
       ORDER BY b.created_at DESC`,
      filter.values
    );
    const bookings = bookingsResult.rows;

    const bookingIds = bookings.map((booking) => booking.id);
    if (!bookingIds.length) {
      return res.json({ bookings: [] });
    }

    const paymentsResult = await pool.query(
      "SELECT booking_id, amount, method, note, created_at FROM payments WHERE booking_id = ANY($1::uuid[]) ORDER BY created_at ASC",
      [bookingIds]
    );

    const galleryResult = await pool.query(
      "SELECT booking_id, id, file_url, original_name FROM gallery_files WHERE booking_id = ANY($1::uuid[]) ORDER BY uploaded_at ASC",
      [bookingIds]
    );

    const paymentsByBooking = {};
    paymentsResult.rows.forEach((payment) => {
      if (!paymentsByBooking[payment.booking_id]) {
        paymentsByBooking[payment.booking_id] = [];
      }
      paymentsByBooking[payment.booking_id].push(payment);
    });

    const galleryByBooking = {};
    galleryResult.rows.forEach((file) => {
      if (!galleryByBooking[file.booking_id]) {
        galleryByBooking[file.booking_id] = [];
      }
      galleryByBooking[file.booking_id].push(file);
    });

    const response = bookings.map((booking) => {
      const payments = paymentsByBooking[booking.id] || [];
      const paidTotal = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
      return {
        id: booking.id,
        status: booking.status,
        eventDate: booking.event_date,
        location: booking.location,
        packageName: booking.package_name,
        total: Number(booking.total),
        depositPaid: Number(booking.deposit_paid),
        paidTotal,
        balance: Math.max(Number(booking.total) - paidTotal, 0),
        albums: booking.albums,
        boardPrice: Number(booking.board_price),
        droneStills: booking.drone_stills,
        notes: booking.notes,
        createdAt: booking.created_at,
        client: {
          id: booking.client_id,
          name: booking.display_name,
          username: booking.username,
          phone: booking.phone,
          email: booking.email
        },
        payments,
        gallery: galleryByBooking[booking.id] || []
      };
    });

    return res.json({ bookings: response });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to load bookings." });
  }
});

app.get("/api/admin/bookings/export", requireAdmin, async (req, res) => {
  try {
    const filter = buildBookingDateFilter(req.query);
    if (filter.error) {
      return res.status(400).json({ error: filter.error });
    }

    const result = await pool.query(
      `SELECT b.id, c.display_name, c.username, c.phone, c.email, b.event_date, b.package_name, b.total, b.deposit_paid, b.status, b.created_at, COALESCE(SUM(p.amount), 0) AS paid_total
       FROM bookings b
       JOIN clients c ON b.client_id = c.id
       LEFT JOIN payments p ON p.booking_id = b.id
       ${filter.clause}
       GROUP BY b.id, c.id
       ORDER BY b.created_at DESC`,
      filter.values
    );

    const rows = result.rows.map((row) => {
      const paidTotal = Number(row.paid_total || 0);
      return {
        booking_id: row.id,
        client_name: row.display_name,
        username: row.username,
        phone: row.phone,
        email: row.email,
        event_date: row.event_date,
        package_name: row.package_name,
        total: row.total,
        deposit_paid: row.deposit_paid,
        paid_total: paidTotal,
        balance: Math.max(Number(row.total) - paidTotal, 0),
        status: row.status,
        created_at: row.created_at
      };
    });

    const csv = createCsv(rows);
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=bookings.csv");
    return res.send(csv);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to export bookings." });
  }
});

app.delete("/api/admin/clients/:id", requireAdmin, async (req, res) => {
  try {
    const clientId = req.params.id;
    const clientResult = await pool.query(
      "SELECT id FROM clients WHERE id = $1",
      [clientId]
    );

    if (!clientResult.rows.length) {
      return res.status(404).json({ error: "Client not found." });
    }

    const bookingIdsResult = await pool.query(
      "SELECT id FROM bookings WHERE client_id = $1",
      [clientId]
    );
    const bookingIds = bookingIdsResult.rows.map((row) => row.id);

    const dbClient = await pool.connect();
    try {
      await dbClient.query("BEGIN");
      if (bookingIds.length) {
        await dbClient.query(
          "DELETE FROM message_logs WHERE booking_id = ANY($1::uuid[])",
          [bookingIds]
        );
      }
      await dbClient.query("DELETE FROM clients WHERE id = $1", [clientId]);
      await dbClient.query("COMMIT");
    } catch (error) {
      await dbClient.query("ROLLBACK");
      throw error;
    } finally {
      dbClient.release();
    }

    await removeBookingUploads(bookingIds);

    return res.json({
      deletedClientId: clientId,
      deletedBookings: bookingIds.length
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to delete client." });
  }
});

app.patch("/api/admin/bookings/:id/status", requireAdmin, async (req, res) => {
  try {
    const status = normalizeText(req.body.status);
    if (!STATUSES.has(status)) {
      return res.status(400).json({ error: "Invalid status." });
    }
    const bookingResult = await pool.query(
      `SELECT b.id, b.status, b.event_date, b.location, b.package_name, b.total,
              c.id AS client_id, c.display_name, c.email, c.username, c.portal_password
       FROM bookings b
       JOIN clients c ON b.client_id = c.id
       WHERE b.id = $1`,
      [req.params.id]
    );
    if (!bookingResult.rows.length) {
      return res.status(404).json({ error: "Booking not found." });
    }

    const booking = bookingResult.rows[0];
    const updateResult = await pool.query(
      "UPDATE bookings SET status = $1 WHERE id = $2 RETURNING id, status",
      [status, req.params.id]
    );

    const response = { booking: updateResult.rows[0] };
    const shouldSendInvoice = booking.status !== status
      && (status === "approved" || status === "confirmed");

    if (shouldSendInvoice) {
      if (!booking.email) {
        response.invoiceEmail = { status: "skipped", error: "Client email missing." };
      } else {
        let portalPassword = booking.portal_password;
        if (!portalPassword) {
          portalPassword = generatePassword(8);
          const passwordHash = await bcrypt.hash(portalPassword, 10);
          await pool.query(
            "UPDATE clients SET password_hash = $1, portal_password = $2 WHERE id = $3",
            [passwordHash, portalPassword, booking.client_id]
          );
        }

        const paidTotalResult = await pool.query(
          "SELECT COALESCE(SUM(amount), 0) AS paid_total FROM payments WHERE booking_id = $1",
          [booking.id]
        );
        const paidTotal = Number(paidTotalResult.rows[0].paid_total || 0);
        const totalAmount = Number(booking.total) || 0;
        const totals = {
          total: totalAmount,
          minDeposit: Math.ceil(totalAmount * 0.5)
        };
        const balanceDue = Math.max(totals.minDeposit - paidTotal, 0);

        const portalUrl = buildPortalUrl(req);
        const emailText = buildInvoiceEmail({
          clientName: booking.display_name,
          username: booking.username,
          password: portalPassword,
          booking: {
            id: booking.id,
            eventDate: booking.event_date,
            location: booking.location,
            packageName: booking.package_name
          },
          totals,
          paidTotal,
          balanceDue,
          portalUrl,
          statusLabel: status
        });

        let attachments = null;
        try {
          const pdfBuffer = await buildInvoicePdfBuffer({
            clientName: booking.display_name,
            username: booking.username,
            password: portalPassword,
            booking: {
              id: booking.id,
              eventDate: booking.event_date,
              location: booking.location,
              packageName: booking.package_name
            },
            totals,
            paidTotal,
            balanceDue,
            portalUrl,
            statusLabel: status
          });
          attachments = [
            {
              filename: `invoice-${booking.id}.pdf`,
              content: pdfBuffer,
              contentType: "application/pdf"
            }
          ];
        } catch (error) {
          console.error("Failed to generate invoice PDF:", error);
        }

        const emailResult = await sendEmail({
          to: booking.email,
          subject: `Lumen Photography invoice - booking ${status}`,
          text: emailText,
          attachments
        });

        await pool.query(
          "INSERT INTO message_logs (booking_id, channel, to_number, message, status, provider_message_id, error) VALUES ($1, $2, $3, $4, $5, $6, $7)",
          [
            booking.id,
            "email",
            booking.email,
            emailText,
            emailResult.status,
            emailResult.messageId || null,
            emailResult.error || null
          ]
        );

        response.invoiceEmail = { status: emailResult.status };
        if (emailResult.error) {
          response.invoiceEmail.error = emailResult.error;
        }
      }
    }

    return res.json(response);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to update status." });
  }
});

app.post("/api/admin/bookings/:id/payments", requireAdmin, async (req, res) => {
  try {
    const amount = Number(req.body.amount) || 0;
    const method = normalizeText(req.body.method) || "manual";
    const note = normalizeText(req.body.note);
    if (amount <= 0) {
      return res.status(400).json({ error: "Payment amount must be greater than 0." });
    }

    const result = await pool.query(
      "INSERT INTO payments (booking_id, amount, method, note) VALUES ($1, $2, $3, $4) RETURNING booking_id, amount, method, note, created_at",
      [req.params.id, amount, method, note || null]
    );

    return res.json({ payment: result.rows[0] });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to record payment." });
  }
});

app.post("/api/admin/bookings/:id/gallery", requireAdmin, upload.array("files", 20), async (req, res) => {
  try {
    const bookingId = req.params.id;
    if (!req.files || !req.files.length) {
      return res.status(400).json({ error: "No files uploaded." });
    }

    const inserts = [];
    for (const file of req.files) {
      const fileUrl = `/uploads/${bookingId}/${file.filename}`;
      inserts.push({
        bookingId,
        fileName: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        fileSize: file.size,
        fileUrl
      });
    }

    const values = [];
    const placeholders = inserts.map((item, index) => {
      const base = index * 6;
      values.push(
        item.bookingId,
        item.fileName,
        item.originalName,
        item.mimeType,
        item.fileSize,
        item.fileUrl
      );
      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6})`;
    });

    const result = await pool.query(
      `INSERT INTO gallery_files (booking_id, file_name, original_name, mime_type, file_size, file_url) VALUES ${placeholders.join(",")} RETURNING id, file_url, original_name`,
      values
    );

    return res.json({ files: result.rows });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Unable to upload files." });
  }
});

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE"
      ? `File too large. Max ${uploadMaxMb}MB per file.`
      : "Upload failed.";
    return res.status(413).json({ error: message });
  }
  return next(err);
});

app.listen(PORT, () => {
  ensureDefaultAdmin()
    .then(() => console.log(`Server running on port ${PORT}`))
    .catch((error) => console.error("Admin bootstrap failed:", error));
});
