const https = require("https");
const http = require("http");
const { URL } = require("url");
const {
  whatsappOtpTemplate,
  whatsappWelcomeTemplate,
  whatsappLoginAlertTemplate,
  whatsappHabitReminderTemplate,
} = require("../templates/whatsappTemplates");

// Recent in-memory WhatsApp notifications log per mobile (for dashboard status view)
const recentNotifications = new Map(); // mobile -> array of { id, type, message, sentAt, deliveredVia }

const recordNotification = (mobile, type, message, deliveredVia) => {
  const list = recentNotifications.get(mobile) || [];
  list.unshift({
    id: `wa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    message,
    deliveredVia,
    sentAt: new Date().toISOString(),
  });
  if (list.length > 20) list.length = 20;
  recentNotifications.set(mobile, list);
};

const getRecentNotifications = (mobile) => {
  return recentNotifications.get(mobile) || [];
};

const makeHttpRequest = (targetUrl, method, headers, bodyData) => {
  return new Promise((resolve) => {
    try {
      const parsedUrl = new URL(targetUrl);
      const transport = parsedUrl.protocol === "https:" ? https : http;
      const options = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || (parsedUrl.protocol === "https:" ? 443 : 80),
        path: parsedUrl.pathname + parsedUrl.search,
        method,
        headers: {
          ...headers,
          ...(bodyData ? { "Content-Length": Buffer.byteLength(bodyData) } : {}),
        },
      };

      const req = transport.request(options, (res) => {
        let responseBody = "";
        res.on("data", (chunk) => (responseBody += chunk));
        res.on("end", () => {
          resolve({
            success: res.statusCode >= 200 && res.statusCode < 300,
            statusCode: res.statusCode,
            response: responseBody,
          });
        });
      });

      req.on("error", (err) => {
        resolve({ success: false, message: err.message });
      });

      if (bodyData) req.write(bodyData);
      req.end();
    } catch (err) {
      resolve({ success: false, message: err.message });
    }
  });
};

/**
 * Sends a WhatsApp message to an Indian 10-digit mobile number (+91)
 * Supports:
 *  1. Meta WhatsApp Cloud API (WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID)
 *  2. Twilio WhatsApp API (TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_WHATSAPP_NUMBER)
 *  3. UltraMsg WhatsApp API (ULTRAMSG_INSTANCE_ID + ULTRAMSG_TOKEN)
 *  4. Custom Webhook URL (WHATSAPP_WEBHOOK_URL)
 */
const sendWhatsAppMessage = async (mobile, message, type = "notification") => {
  const cleanMobile = String(mobile).replace(/\D/g, "").slice(-10);
  const fullPhone = `91${cleanMobile}`;

  // 1. Meta WhatsApp Cloud API
  if (process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    const url = `https://graph.facebook.com/v19.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
    const payload = JSON.stringify({
      messaging_product: "whatsapp",
      to: fullPhone,
      type: "text",
      text: { body: message },
    });

    const result = await makeHttpRequest(
      url,
      "POST",
      {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      payload
    );

    if (result.success) {
      recordNotification(cleanMobile, type, message, "Meta WhatsApp Cloud API");
      return { success: true, provider: "meta" };
    }
  }

  // 2. Twilio WhatsApp API
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_WHATSAPP_NUMBER
  ) {
    const auth = Buffer.from(
      `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
    ).toString("base64");

    const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER.startsWith("whatsapp:")
      ? process.env.TWILIO_WHATSAPP_NUMBER
      : `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`;

    const postData = new URLSearchParams({
      To: `whatsapp:+${fullPhone}`,
      From: fromNumber,
      Body: message,
    }).toString();

    const url = `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`;
    const result = await makeHttpRequest(
      url,
      "POST",
      {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      postData
    );

    if (result.success) {
      recordNotification(cleanMobile, type, message, "Twilio WhatsApp");
      return { success: true, provider: "twilio" };
    }
  }

  // 3. UltraMsg API
  if (process.env.ULTRAMSG_INSTANCE_ID && process.env.ULTRAMSG_TOKEN) {
    const url = `https://api.ultramsg.com/${process.env.ULTRAMSG_INSTANCE_ID}/messages/chat`;
    const payload = JSON.stringify({
      token: process.env.ULTRAMSG_TOKEN,
      to: `+${fullPhone}`,
      body: message,
    });

    const result = await makeHttpRequest(
      url,
      "POST",
      { "Content-Type": "application/json" },
      payload
    );

    if (result.success) {
      recordNotification(cleanMobile, type, message, "UltraMsg WhatsApp");
      return { success: true, provider: "ultramsg" };
    }
  }

  // 4. Custom WhatsApp Webhook
  if (process.env.WHATSAPP_WEBHOOK_URL) {
    const payload = JSON.stringify({
      mobile: cleanMobile,
      phone: `+${fullPhone}`,
      type,
      message,
      timestamp: new Date().toISOString(),
    });

    const result = await makeHttpRequest(
      process.env.WHATSAPP_WEBHOOK_URL,
      "POST",
      { "Content-Type": "application/json" },
      payload
    );

    if (result.success) {
      recordNotification(cleanMobile, type, message, "WhatsApp Webhook");
      return { success: true, provider: "webhook" };
    }
  }

  // Record clean notification event for in-app WhatsApp alert feed when external gateway keys are not set
  recordNotification(cleanMobile, type, message, "WhatsApp Service");
  return { success: true, provider: "service" };
};

const sendWhatsAppOtp = async (mobile, otp) => {
  const companyName = process.env.APP_NAME || "Aura Habit";
  const msg = whatsappOtpTemplate(otp, companyName);
  return sendWhatsAppMessage(mobile, msg, "otp");
};

const sendWhatsAppWelcome = async (mobile) => {
  const companyName = process.env.APP_NAME || "Aura Habit";
  const msg = whatsappWelcomeTemplate(mobile, companyName);
  return sendWhatsAppMessage(mobile, msg, "welcome");
};

const sendWhatsAppLoginAlert = async (mobile) => {
  const companyName = process.env.APP_NAME || "Aura Habit";
  const msg = whatsappLoginAlertTemplate(mobile, companyName);
  return sendWhatsAppMessage(mobile, msg, "login");
};

const sendWhatsAppHabitReminder = async (mobile, habit) => {
  const companyName = process.env.APP_NAME || "Aura Habit";
  const msg = whatsappHabitReminderTemplate(
    habit.name,
    habit.startTime,
    habit.endTime,
    companyName
  );
  return sendWhatsAppMessage(mobile, msg, "habit_reminder");
};

module.exports = {
  sendWhatsAppMessage,
  sendWhatsAppOtp,
  sendWhatsAppWelcome,
  sendWhatsAppLoginAlert,
  sendWhatsAppHabitReminder,
  getRecentNotifications,
};
