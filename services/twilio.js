const fetch = global.fetch || require("node-fetch");

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const smsFrom = process.env.TWILIO_SMS_FROM;
const whatsappFrom = process.env.TWILIO_WHATSAPP_FROM;
const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;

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

function hasCoreConfig() {
  return isConfiguredValue(accountSid) && isConfiguredValue(authToken);
}

function hasSmsConfig() {
  return hasCoreConfig() && (isConfiguredValue(messagingServiceSid) || isConfiguredValue(smsFrom));
}

function hasWhatsAppConfig() {
  return hasCoreConfig() && isConfiguredValue(whatsappFrom);
}

function getBaseUrl() {
  if (!isConfiguredValue(accountSid)) {
    return "";
  }
  return `https://api.twilio.com/2010-04-01/Accounts/${accountSid}`;
}

function toWhatsAppNumber(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) {
    return "";
  }
  return trimmed.startsWith("whatsapp:") ? trimmed : `whatsapp:${trimmed}`;
}

async function sendTwilioMessage({ to, body, from, useMessagingService }) {
  if (!hasCoreConfig()) {
    throw new Error("Twilio is not configured.");
  }

  const url = `${getBaseUrl()}/Messages.json`;
  if (!url) {
    throw new Error("Twilio base URL missing.");
  }

  const params = new URLSearchParams();
  params.set("To", to);
  params.set("Body", body);
  if (useMessagingService && isConfiguredValue(messagingServiceSid)) {
    params.set("MessagingServiceSid", messagingServiceSid);
  } else if (from) {
    params.set("From", from);
  }

  const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Basic ${authHeader}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: params.toString()
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload.message || payload.error || "Twilio request failed.";
    throw new Error(message);
  }

  return { providerId: payload.sid };
}

async function sendSmsMessage(to, text) {
  const from = isConfiguredValue(smsFrom) ? smsFrom : "";
  const useMessagingService = !from;
  const result = await sendTwilioMessage({
    to,
    body: text,
    from,
    useMessagingService
  });
  return result;
}

async function sendWhatsAppMessage(to, text) {
  const from = toWhatsAppNumber(whatsappFrom);
  const result = await sendTwilioMessage({
    to: toWhatsAppNumber(to),
    body: text,
    from,
    useMessagingService: false
  });
  return result;
}

async function sendWithFallback(to, text) {
  if (hasWhatsAppConfig()) {
    try {
      const result = await sendWhatsAppMessage(to, text);
      return { channel: "whatsapp", status: "sent", providerId: result.providerId };
    } catch (error) {
      if (!hasSmsConfig()) {
        return { channel: "whatsapp", status: "failed", error: error.message };
      }
    }
  }

  if (hasSmsConfig()) {
    try {
      const result = await sendSmsMessage(to, text);
      return { channel: "sms", status: "sent", providerId: result.providerId };
    } catch (error) {
      return { channel: "sms", status: "failed", error: error.message };
    }
  }

  return {
    channel: "none",
    status: "skipped",
    error: "Twilio not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and a sender."
  };
}

module.exports = {
  sendWithFallback
};
