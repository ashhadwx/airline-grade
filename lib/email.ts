/**
 * Stub email service: logs to server console instead of sending real emails.
 * Replace with a real provider (SendGrid, Resend, etc.) in production.
 */

export interface SendEmailOptions {
  to: string;
  subject: string;
  html?: string;
  text?: string;
}

export async function sendEmail(options: SendEmailOptions): Promise<void> {
  const { to, subject, html, text } = options;
  const body = text ?? (html ? html.replace(/<[^>]*>/g, "").slice(0, 200) : "");
  console.log("[EMAIL STUB]", {
    to,
    subject,
    body: body.slice(0, 100) + (body.length > 100 ? "..." : ""),
    timestamp: new Date().toISOString(),
  });
}

export async function sendPasswordResetEmail(to: string, resetLink: string): Promise<void> {
  await sendEmail({
    to,
    subject: "Reset your password - Air Hostess Schedule",
    text: `Click to reset your password: ${resetLink}`,
    html: `<p>Click to reset your password: <a href="${resetLink}">${resetLink}</a></p>`,
  });
}

export async function sendLeaveApprovalEmail(
  to: string,
  status: "approved" | "rejected",
  leaveType: string,
  start: string,
  end: string
): Promise<void> {
  await sendEmail({
    to,
    subject: `Leave ${status} - Air Hostess Schedule`,
    text: `Your ${leaveType} leave (${start} - ${end}) has been ${status}.`,
  });
}

export async function sendSwapNotificationEmail(
  to: string,
  subject: string,
  body: string
): Promise<void> {
  await sendEmail({ to, subject, text: body });
}
