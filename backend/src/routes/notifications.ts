import express from 'express';
import nodemailer from 'nodemailer';
import Task from '../models/Task';

const router = express.Router();

// Create transporter (uses env vars or ethereal for testing)
function getTransporter() {
  if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
    return nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE || 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });
  }
  // Fallback: Ethereal (test account - logs to console)
  return null;
}

// POST /api/notifications/email - send email reminder
router.post('/email', async (req, res) => {
  try {
    const { taskId, to, subject, body } = req.body;

    if (!to || !subject || !body) {
      return res.status(400).json({ message: 'Missing required fields: to, subject, body' });
    }

    const transporter = getTransporter();
    if (!transporter) {
      // No real email configured — simulate success & log to console
      console.log(`📧 EMAIL (simulated) to: ${to}`);
      console.log(`   Subject: ${subject}`);
      console.log(`   Body: ${body}`);
      return res.json({ success: true, simulated: true, message: 'Email simulated (configure EMAIL_USER/EMAIL_PASS in .env for real delivery)' });
    }

    await transporter.sendMail({
      from: `"Lumina Reminders" <${process.env.EMAIL_USER}>`,
      to,
      subject,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 520px; margin: 0 auto; background: #f8fafc; border-radius: 16px; overflow: hidden;">
          <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6); padding: 32px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px; font-weight: 800;">⚡ Lumina Reminder</h1>
          </div>
          <div style="padding: 32px;">
            <h2 style="color: #1e293b; font-size: 18px; margin-bottom: 12px;">${subject}</h2>
            <p style="color: #64748b; line-height: 1.6;">${body}</p>
            <div style="margin-top: 24px; padding: 16px; background: #f1f5f9; border-radius: 12px; border-left: 4px solid #6366f1;">
              <p style="color: #475569; margin: 0; font-size: 14px;">Open your Lumina app to view and complete this task.</p>
            </div>
          </div>
          <div style="padding: 16px 32px; background: #f1f5f9; text-align: center;">
            <p style="color: #94a3b8; font-size: 12px; margin: 0;">Lumina Smart Productivity · Sent from your personal assistant</p>
          </div>
        </div>
      `,
    });

    res.json({ success: true, message: 'Email sent successfully' });
  } catch (error: any) {
    console.error('Email error:', error.message);
    res.status(500).json({ message: 'Failed to send email', error: error.message });
  }
});

// POST /api/notifications/whatsapp - send WhatsApp message via Twilio
router.post('/whatsapp', async (req, res) => {
  try {
    const { to, message } = req.body;
    if (!to || !message) return res.status(400).json({ message: 'Missing fields: to, message' });

    const accountSid = process.env.TWILIO_SID;
    const authToken = process.env.TWILIO_AUTH;
    const fromNumber = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';

    if (!accountSid || !authToken) {
      // Simulate
      console.log(`📱 WHATSAPP (simulated) to: ${to}`);
      console.log(`   Message: ${message}`);
      return res.json({ success: true, simulated: true, message: 'WhatsApp simulated (configure TWILIO_SID/TWILIO_AUTH in .env for real delivery)' });
    }

    let twilio: any = null;
    try {
      twilio = require('twilio');
    } catch (e) {}
    if (!twilio) {
      return res.json({ success: true, simulated: true, message: 'Twilio not installed. Run: npm install twilio' });
    }

    const client = (twilio as any).default(accountSid, authToken);
    await client.messages.create({
      body: `🔔 Lumina Reminder: ${message}`,
      from: fromNumber,
      to: `whatsapp:${to}`,
    });

    res.json({ success: true, message: 'WhatsApp message sent successfully' });
  } catch (error: any) {
    console.error('WhatsApp error:', error.message);
    res.status(500).json({ message: 'Failed to send WhatsApp message', error: error.message });
  }
});

// POST /api/notifications/sms - send SMS via Twilio
router.post('/sms', async (req, res) => {
  try {
    const { to, message } = req.body;
    if (!to || !message) return res.status(400).json({ message: 'Missing fields: to, message' });

    const accountSid = process.env.TWILIO_SID;
    const authToken = process.env.TWILIO_AUTH;
    const fromSms = process.env.TWILIO_SMS_FROM || process.env.TWILIO_FROM;

    if (!accountSid || !authToken || !fromSms) {
      console.log(`📱 SMS (simulated) to: ${to} | Message: ${message}`);
      return res.json({ success: true, simulated: true, message: 'SMS simulated (add TWILIO_SID, TWILIO_AUTH, TWILIO_SMS_FROM to .env)' });
    }

    let twilio: any = null;
    try {
      twilio = require('twilio');
    } catch (e) {}
    if (!twilio) return res.json({ success: true, simulated: true, message: 'Run: npm install twilio' });

    const client = (twilio as any).default(accountSid, authToken);
    await client.messages.create({ body: `🔔 Lumina: ${message}`, from: fromSms, to });
    res.json({ success: true, message: 'SMS sent successfully' });
  } catch (error: any) {
    res.status(500).json({ message: 'SMS Error', error: error.message });
  }
});

// GET /api/notifications/test - test all notification setups
router.get('/test', async (req, res) => {
  res.json({
    email: { configured: !!(process.env.EMAIL_USER && process.env.EMAIL_PASS), service: process.env.EMAIL_SERVICE || 'gmail' },
    whatsapp: { configured: !!(process.env.TWILIO_SID && process.env.TWILIO_AUTH) },
    sms: { configured: !!(process.env.TWILIO_SID && process.env.TWILIO_AUTH && process.env.TWILIO_SMS_FROM) },
  });
});

export default router;
