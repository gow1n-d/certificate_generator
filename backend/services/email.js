const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');

async function sendEmail(smtpConfig, toEmail, subject, body, attachmentPath) {
  const transporter = nodemailer.createTransport({
    host: smtpConfig.host || 'smtp.gmail.com',
    port: smtpConfig.port || 587,
    secure: false,
    auth: {
      user: smtpConfig.user,
      pass: smtpConfig.pass
    }
  });
  
  const mailOptions = {
    from: smtpConfig.from || smtpConfig.user,
    to: toEmail,
    subject: subject || 'Certificate of Participation – ICSDET 2026',
    text: body || 'Dear Recipient,\n\nYour certificate has been generated successfully.\n\nRegards,\nOrganizing Team',
    attachments: [
      {
        filename: path.basename(attachmentPath),
        path: attachmentPath
      }
    ]
  };
  
  await transporter.sendMail(mailOptions);
  return true;
}

module.exports = { sendEmail };