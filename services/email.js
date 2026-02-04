const nodemailer = require("nodemailer");

const SMTP_HOST = process.env.SMTP_HOST || "";
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = process.env.SMTP_USER || "";
const SMTP_PASS = process.env.SMTP_PASS || "";
const SMTP_SECURE = String(process.env.SMTP_SECURE || "").toLowerCase() === "true";
const EMAIL_FROM = process.env.EMAIL_FROM || SMTP_USER || "no-reply@lumen.local";
const EMAIL_REPLY_TO = process.env.EMAIL_REPLY_TO || "";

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

function isEmailConfigured() {
  return isConfiguredValue(SMTP_HOST)
    && isConfiguredValue(SMTP_USER)
    && isConfiguredValue(SMTP_PASS);
}

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_SECURE,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS
    }
  });

  return cachedTransporter;
}

async function sendEmail({ to, subject, text, attachments }) {
  if (!to) {
    return { status: "skipped", error: "Recipient email missing." };
  }

  if (!isEmailConfigured()) {
    return {
      status: "skipped",
      error: "Email is not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS."
    };
  }

  try {
    const transporter = getTransporter();
    const message = {
      from: EMAIL_FROM,
      to,
      subject,
      text
    };
    if (EMAIL_REPLY_TO) {
      message.replyTo = EMAIL_REPLY_TO;
    }
    if (Array.isArray(attachments) && attachments.length) {
      message.attachments = attachments;
    }

    const info = await transporter.sendMail(message);
    return { status: "sent", messageId: info.messageId };
  } catch (error) {
    return { status: "failed", error: error.message };
  }
}

module.exports = {
  sendEmail,
  isEmailConfigured
};
