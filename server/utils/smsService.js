const https = require("https");
const { welcomeOtpTemplate } = require("../templates/smsTemplates");

/**
 * Fast2SMS Gateway Dispatcher
 */
const sendSMS = async (mobile, otp) => {
  const companyName = process.env.APP_NAME || "Aura Habit";

  if (process.env.FAST2SMS_API_KEY) {
    return new Promise((resolve) => {
      const data = JSON.stringify({
        route: "otp",
        variables_values: otp,
        numbers: mobile,
      });

      const options = {
        hostname: "www.fast2sms.com",
        port: 443,
        path: "/dev/bulkV2",
        method: "POST",
        headers: {
          authorization: process.env.FAST2SMS_API_KEY,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(data),
        },
      };

      const req = https.request(options, (res) => {
        let responseBody = "";
        res.on("data", (chunk) => (responseBody += chunk));
        res.on("end", () => {
          try {
            const parsed = JSON.parse(responseBody);
            if (parsed.return === true) {
              resolve({ success: true, response: parsed });
            } else {
              // Fast2SMS returned an issue (e.g. website verification or ₹100 activation)
              resolve({
                success: false,
                code: parsed.status_code,
                message: parsed.message || "Fast2SMS API rejected request",
              });
            }
          } catch (e) {
            resolve({ success: false, message: "Invalid response from Fast2SMS" });
          }
        });
      });

      req.on("error", (err) => {
        resolve({ success: false, message: err.message });
      });

      req.write(data);
      req.end();
    });
  }

  // Twilio Alternate
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER
  ) {
    const message = welcomeOtpTemplate(otp, companyName);
    return new Promise((resolve) => {
      const auth = Buffer.from(
        `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
      ).toString("base64");

      const postData = new URLSearchParams({
        To: `+91${mobile}`,
        From: process.env.TWILIO_PHONE_NUMBER,
        Body: message,
      }).toString();

      const options = {
        hostname: "api.twilio.com",
        port: 443,
        path: `/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
          "Content-Length": Buffer.byteLength(postData),
        },
      };

      const req = https.request(options, (res) => {
        let responseBody = "";
        res.on("data", (chunk) => (responseBody += chunk));
        res.on("end", () => resolve({ success: true }));
      });

      req.on("error", () => resolve({ success: false }));
      req.write(postData);
      req.end();
    });
  }

  return { success: false, message: "No SMS gateway configured." };
};

module.exports = { sendSMS };
