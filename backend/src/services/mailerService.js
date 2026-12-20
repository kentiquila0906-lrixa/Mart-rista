const nodemailer = require('nodemailer');

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');

  if (!host || !user || !pass) {
    throw new Error('SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) are not configured in backend/.env');
  }

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  return cachedTransporter;
}

async function verifySmtpConnection() {
  const transporter = getTransporter();
  await transporter.verify();
  return true;
}

async function sendOtpEmail({ toEmail, otpCode }) {
  const transporter = getTransporter();
  const fromAddress = `"Mart-rista NDMU" <${process.env.SMTP_USER}>`;

  await transporter.sendMail({
    from: fromAddress,
    to: toEmail,
    subject: `${otpCode} is your Mart-rista NDMU verification code`,
    text: [
      'Notre Dame of Marbel University — Mart-rista Student Marketplace',
      '',
      `Your 6-digit verification code is: ${otpCode}`,
      '',
      'This code expires in 10 minutes. Never share this code with anyone.',
      'If you did not request this code, you may safely ignore this email.',
    ].join('\n'),
    html: `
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
    `,
  });
}

module.exports = {
  verifySmtpConnection,
  sendOtpEmail,
};
