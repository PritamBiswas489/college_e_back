import nodemailer from "nodemailer";

function createTransport() {
  const host = process.env.SMTP_HOST;
  if (!host) return null;
  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
  });
}

export async function sendTemporaryPasswordEmail(email, fullName, temporaryPassword) {
  const transport = createTransport();
  if (!transport) return { sent: false, reason: "SMTP not configured" };

  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: "Your College E-Attendance account password",
    text: `Hello ${fullName},\n\nYour temporary password is: ${temporaryPassword}\n\nSign in and change this password immediately on your first login.\n`,
    html: `<p>Hello ${fullName},</p><p>Your temporary password is: <strong>${temporaryPassword}</strong></p><p>Sign in and change this password immediately on your first login.</p>`,
  });
  return { sent: true };
}
