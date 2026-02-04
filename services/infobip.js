const fetch = global.fetch || require("node-fetch");

const baseUrl = process.env.INFOBIP_BASE_URL;
const apiKey = process.env.INFOBIP_API_KEY;
const whatsappFrom = process.env.INFOBIP_WHATSAPP_FROM;
const smsFrom = process.env.INFOBIP_SMS_FROM;

function normalizeBaseUrl(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) {
    return "";
  }

  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withScheme.replace(/\/$/, "");
}

const normalizedBaseUrl = normalizeBaseUrl(baseUrl);

function isConfigured(value) {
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

function hasWhatsAppConfig() {
  return isConfigured(normalizedBaseUrl) && isConfigured(apiKey) && isConfigured(whatsappFrom);
}

function hasSmsConfig() {
  return isConfigured(normalizedBaseUrl) && isConfigured(apiKey) && isConfigured(smsFrom);
}

async function sendWhatsAppMessage(to, text) {
  const url = `${normalizedBaseUrl}/whatsapp/1/message/text`;
  const body = {
    from: whatsappFrom,
    to,
    content: {
      text
    }
  };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `App ${apiKey}`
    },
    body: JSON.stringify(body)
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = payload.requestError || payload;
    throw new Error(JSON.stringify(error));
  }

  const providerId = payload.messages && payload.messages[0] ? payload.messages[0].messageId : null;
  return { providerId };
}

async function sendSmsMessage(to, text) {
  const url = `${normalizedBaseUrl}/sms/2/text/advanced`;
  const body = {
    messages: [
      {
        from: smsFrom,
        destinations: [{ to }],
        text
      }
    ]
  };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `App ${apiKey}`
    },
    body: JSON.stringify(body)
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = payload.requestError || payload;
    throw new Error(JSON.stringify(error));
  }

  const providerId = payload.messages && payload.messages[0] ? payload.messages[0].messageId : null;
  return { providerId };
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
    error: "Infobip not configured. Set INFOBIP_BASE_URL, INFOBIP_API_KEY, and a sender ID."
  };
}

module.exports = {
  sendWithFallback
};
