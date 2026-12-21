const nodemailer = require('nodemailer');

let cachedTransporter = null;

function buildOtpEmailContent(otpCode) {
  const subject = `${otpCode} is your Mart-rista NDMU verification code`;
  const text = [
    'Notre Dame of Marbel University — Mart-rista Student Marketplace',
    '',
    `Your 6-digit verification code is: ${otpCode}`,
    '',
    'This code expires in 10 minutes. Never share this code with anyone.',
    'If you did not request this code, you may safely ignore this email.',
  ].join('\n');

  const html = `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; border: 1px solid #dce3df; border-radius: 12px; overflow: hidden;">
        <div style="background: #1B4332; color: #ffffff; padding: 20px; border-bottom: 3px solid #D4AF37;">
          <h2 style="margin: 0; font-size: 20px;">Mart-rista NDMU</h2>
          <p style="margin: 4px 0 0; font-size: 12px; color: #cbe3d5;">Closed-Loop Student Community Marketplace</p>
        </div>
        <div style="padding: 24px; background: #ffffff; color: #1e293b;">
          <p style="margin-top: 0;">Use the 6-digit One-Time Password below to verify your <strong>@ndmu.edu.ph</strong> account:</p>
          <div style="background: #FEF6DC; border: 1px solid #E9C46A; border-radius: 10px; padding: 16px; text-align: center; margin: 20px 0;">
            <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #1B4332;">${otpCode}</span>
          </div>
          <p style="font-size: 13px; color: #5b6b63;">This code expires in <strong>10 minutes</strong> and locks after 5 failed attempts. Never share this code with anyone.</p>
        </div>
      </div>
    `;

  return { subject, text, html };
}

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');

  if (!host || !user || !pass) {
    throw new Error('Email service is not configured (set BREVO_API_KEY or SMTP credentials).');
  }

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  return cachedTransporter;
}

async function verifySmtpConnection() {
  if ((process.env.GMAIL_WEBHOOK_URL || '').trim() || (process.env.BREVO_API_KEY || '').trim()) {
    return true;
  }
  const transporter = getTransporter();
  await transporter.verify();
  return true;
}

async function sendViaGmailWebhook({ toEmail, subject, text, html }) {
  const webhookUrl = (process.env.GMAIL_WEBHOOK_URL || '').trim();
  const webhookSecret = (process.env.GMAIL_WEBHOOK_SECRET || '').trim();

  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    redirect: 'follow',
    body: JSON.stringify({
      secret: webhookSecret,
      to: toEmail,
      subject,
      text,
      html,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const rawText = await res.text();
  let parsed = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = null;
  }

  if (!res.ok || (parsed && parsed.ok === false)) {
    const detail = (parsed && parsed.error) || `HTTP ${res.status}`;
    throw new Error(`Gmail webhook delivery failed: ${detail}`);
  }
}

async function sendViaBrevo({ toEmail, subject, text, html }) {
  const apiKey = (process.env.BREVO_API_KEY || '').trim();
  const senderEmail = (process.env.BREVO_SENDER_EMAIL || process.env.SMTP_USER || '').trim();

  if (!senderEmail) {
    throw new Error('BREVO_SENDER_EMAIL (or SMTP_USER) must be set to your verified Brevo sender email.');
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { name: 'Mart-rista NDMU', email: senderEmail },
      to: [{ email: toEmail }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    const detail = errBody.message || errBody.code || `HTTP ${res.status}`;
    throw new Error(`Brevo email delivery failed: ${detail}`);
  }
}

async function sendOtpEmail({ toEmail, otpCode }) {
  const { subject, text, html } = buildOtpEmailContent(otpCode);

  // 1. Prefer Google Apps Script HTTPS webhook if configured (uses Gmail over port 443)
  if ((process.env.GMAIL_WEBHOOK_URL || '').trim()) {
    await sendViaGmailWebhook({ toEmail, subject, text, html });
    return;
  }

  // 2. Next prefer Brevo HTTPS API (port 443)
  if ((process.env.BREVO_API_KEY || '').trim()) {
    await sendViaBrevo({ toEmail, subject, text, html });
    return;
  }

  // 3. Fallback to local SMTP (e.g. localhost development) with strict timeouts
  const transporter = getTransporter();
  const fromAddress = `"Mart-rista NDMU" <${process.env.SMTP_USER}>`;

  await transporter.sendMail({
    from: fromAddress,
    to: toEmail,
    subject,
    text,
    html,
  });
}

module.exports = {
  verifySmtpConnection,
  sendOtpEmail,
};
