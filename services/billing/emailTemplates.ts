const DEFAULT_APP_URL = 'https://algoedit.ai';
const SUPPORT_EMAIL = 'algoeditofficial@gmail.com';

export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeEmailUrl(rawUrl?: string, fallbackBase: string = DEFAULT_APP_URL): string {
  const candidate = String(rawUrl || '').trim();
  if (!candidate) return fallbackBase;
  if (candidate.startsWith('/')) return `${fallbackBase}${candidate}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Ignore invalid URL and return safe fallback
  }
  return fallbackBase;
}

interface LayoutOptions {
  preheader: string;
  badge: string;
  title: string;
  intro: string;
  bodyHtml?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  metaRows?: Array<{ label: string; value: string; highlight?: boolean }>;
  outro?: string;
  appUrl?: string;
}

function renderAlgoEditLayout(opts: LayoutOptions): string {
  const baseUrl = sanitizeEmailUrl(opts.appUrl, DEFAULT_APP_URL);
  const safeCtaUrl = opts.ctaUrl ? sanitizeEmailUrl(opts.ctaUrl, baseUrl) : '';

  const metaHtml =
    opts.metaRows && opts.metaRows.length > 0
      ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#060913;border:1px solid #1e293b;border-radius:12px;margin:24px 0;border-collapse:separate;">
        ${opts.metaRows
          .map(
            (row, idx) => `
          <tr>
            <td style="padding:12px 16px;font-size:12px;color:#94a3b8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;${
              idx < opts.metaRows!.length - 1 ? 'border-bottom:1px solid #111827;' : ''
            }">${escapeHtml(row.label)}</td>
            <td align="right" style="padding:12px 16px;font-size:12px;font-weight:700;font-family:'SFMono-Regular',Consolas,monospace;color:${
              row.highlight ? '#22d3ee' : '#f8fafc'
            };${idx < opts.metaRows!.length - 1 ? 'border-bottom:1px solid #111827;' : ''}">${escapeHtml(row.value)}</td>
          </tr>`
          )
          .join('')}
      </table>`
      : '';

  const ctaHtml =
    opts.ctaLabel && safeCtaUrl
      ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:28px 0 8px;">
        <tr>
          <td align="center">
            <a href="${escapeHtml(safeCtaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:14px 32px;background:linear-gradient(135deg,#ffffff 0%,#afc3cf 100%);background-color:#ffffff;color:#050709;text-decoration:none;border-radius:10px;font-size:13px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
              ${escapeHtml(opts.ctaLabel)}
            </a>
          </td>
        </tr>
      </table>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <title>${escapeHtml(opts.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#03050C;color:#E2E8F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(opts.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#03050C;padding:32px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background-color:#0B0F19;border:1px solid #1E293B;border-radius:18px;overflow:hidden;">
          <tr>
            <td style="padding:26px 32px;background:linear-gradient(135deg,#0B1120 0%,#05070E 100%);border-bottom:1px solid #1E293B;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="width:32px;height:32px;border-radius:8px;background:linear-gradient(135deg,#FFFFFF 0%,#8DB8CC 100%);text-align:center;vertical-align:middle;font-weight:900;font-size:16px;color:#050709;font-family:'SFMono-Regular',Consolas,monospace;">A</td>
                        <td style="padding-left:10px;font-size:16px;font-weight:900;letter-spacing:0.14em;color:#F8FAFC;text-transform:uppercase;">ALGOEDIT</td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:5px 10px;border-radius:999px;background-color:rgba(34,211,238,0.1);border:1px solid rgba(34,211,238,0.28);color:#22D3EE;font-size:10px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;font-family:'SFMono-Regular',Consolas,monospace;">
                      ${escapeHtml(opts.badge)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 32px 28px;">
              <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:800;color:#FFFFFF;letter-spacing:-0.01em;">
                ${escapeHtml(opts.title)}
              </h1>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#CBD5E1;">
                ${opts.intro}
              </p>
              ${opts.bodyHtml || ''}
              ${metaHtml}
              ${ctaHtml}
              ${
                opts.outro
                  ? `<p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#64748B;">${opts.outro}</p>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td style="padding:22px 32px;background-color:#060913;border-top:1px solid #1E293B;text-align:center;">
              <p style="margin:0 0 8px;font-size:11px;color:#94A3B8;">
                Need assistance? Contact <a href="mailto:${SUPPORT_EMAIL}" style="color:#8DB8CC;text-decoration:none;font-weight:600;">${SUPPORT_EMAIL}</a>
              </p>
              <p style="margin:0;font-size:10px;color:#64748B;letter-spacing:0.04em;">
                &copy; ${new Date().getFullYear()} AlgoEdit AI Studio. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildVerificationTemplate(params: {
  userName?: string;
  verificationUrl: string;
  expiresHours?: number;
  appUrl?: string;
}): RenderedEmailTemplate {
  const name = params.userName || 'Creator';
  const hours = params.expiresHours ?? 24;
  const safeUrl = sanitizeEmailUrl(params.verificationUrl, params.appUrl || DEFAULT_APP_URL);
  const subject = 'Verify your AlgoEdit email address';

  const html = renderAlgoEditLayout({
    preheader: 'Confirm your email address to activate your AlgoEdit workspace.',
    badge: 'Email Verification',
    title: 'Verify Your AlgoEdit Account',
    intro: `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>Welcome to AlgoEdit AI Studio. Confirm your email address below to verify your identity and unlock full workspace access.`,
    ctaLabel: 'Verify Email Address',
    ctaUrl: safeUrl,
    metaRows: [
      { label: 'Verification Window', value: `${hours} Hours (Single Use)`, highlight: true },
      { label: 'Security Protocol', value: 'SHA-256 Tokenized' },
    ],
    outro: `If the button does not open, copy and paste this link into your browser:<br/><span style="color:#94a3b8;word-break:break-all;">${escapeHtml(safeUrl)}</span>`,
    appUrl: params.appUrl,
  });

  const text = `ALGOEDIT EMAIL VERIFICATION\n\nHello ${name},\n\nVerify your AlgoEdit email address using this single-use link (expires in ${hours} hours):\n${safeUrl}\n\nSupport: ${SUPPORT_EMAIL}`;
  return { subject, html, text };
}

export function buildWelcomeTemplate(params: {
  userName?: string;
  tierName?: string;
  initialCredits?: number;
  appUrl?: string;
}): RenderedEmailTemplate {
  const name = params.userName || 'Creator';
  const tier = params.tierName || 'Explorer';
  const credits = params.initialCredits ?? 15;
  const baseUrl = sanitizeEmailUrl(params.appUrl, DEFAULT_APP_URL);
  const subject = 'Welcome to AlgoEdit!';

  const html = renderAlgoEditLayout({
    preheader: `Your AlgoEdit workspace is ready with ${credits} starter credits.`,
    badge: 'Welcome',
    title: `Welcome to AlgoEdit, ${name}`,
    intro: `Your account is active on the <strong>${escapeHtml(tier)}</strong> tier. Start creating images, cinema shots, neural edits, and blueprints from your workspace.`,
    metaRows: [
      { label: 'Active Plan', value: tier },
      { label: 'Starter Credits', value: `${credits.toLocaleString()} Credits`, highlight: true },
    ],
    ctaLabel: 'Open AlgoEdit Studio',
    ctaUrl: baseUrl,
    outro: 'You are receiving this email because you created an AlgoEdit account.',
    appUrl: baseUrl,
  });

  const text = `Welcome to AlgoEdit AI Studio, ${name}!\n\nActive Plan: ${tier}\nStarter Credits: ${credits}\nOpen Studio: ${baseUrl}\n\nSupport: ${SUPPORT_EMAIL}`;
  return { subject, html, text };
}

export function buildLoginOtpTemplate(params: {
  userName?: string;
  otpCode: string;
  expiresMinutes?: number;
  ipAddress?: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const name = params.userName || 'Member';
  const ttl = params.expiresMinutes ?? 15;
  const ip = params.ipAddress || 'Detected Session';
  const subject = `Your AlgoEdit verification code: ${params.otpCode}`;

  const bodyHtml = `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;">
      <tr>
        <td align="center" style="padding:22px;background-color:#050811;border:1px dashed #22D3EE;border-radius:14px;">
          <div style="font-size:10px;letter-spacing:0.18em;text-transform:uppercase;color:#94A3B8;margin-bottom:8px;font-family:'SFMono-Regular',Consolas,monospace;">One-Time Security Code</div>
          <div style="font-size:34px;font-weight:900;letter-spacing:0.24em;color:#FFFFFF;font-family:'SFMono-Regular',Consolas,monospace;">${escapeHtml(params.otpCode)}</div>
        </td>
      </tr>
    </table>`;

  const html = renderAlgoEditLayout({
    preheader: `Use code ${params.otpCode} to verify your AlgoEdit sign-in. Expires in ${ttl} minutes.`,
    badge: 'Login OTP',
    title: 'Authentication Security Code',
    intro: `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>Enter the one-time security code below to complete your sign-in or sensitive account action.`,
    bodyHtml,
    metaRows: [
      { label: 'Code Expires In', value: `${ttl} Minutes (Single Use)`, highlight: true },
      { label: 'Request Origin', value: ip },
    ],
    outro: 'Never share this code with anyone. AlgoEdit team members will never ask for your OTP.',
    appUrl: params.appUrl,
  });

  const text = `ALGOEDIT LOGIN OTP\n\nHello ${name},\nYour one-time verification code is: ${params.otpCode}\nExpires in: ${ttl} minutes (Single Use)\nRequest Origin: ${ip}\n\nIf you did not request this code, secure your account immediately.`;
  return { subject, html, text };
}

export function buildPasswordResetTemplate(params: {
  userName?: string;
  resetUrl: string;
  expiresMinutes?: number;
  ipAddress?: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const name = params.userName || 'Member';
  const ttl = params.expiresMinutes ?? 60;
  const safeUrl = sanitizeEmailUrl(params.resetUrl, params.appUrl || DEFAULT_APP_URL);
  const subject = 'Reset your AlgoEdit password';

  const html = renderAlgoEditLayout({
    preheader: 'Use this single-use link to reset your AlgoEdit account password.',
    badge: 'Account Recovery',
    title: 'Password Reset Request',
    intro: `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>We received a request to reset the password for your AlgoEdit account. Click the button below to choose a new password.`,
    ctaLabel: 'Reset Password',
    ctaUrl: safeUrl,
    metaRows: [
      { label: 'Link Expiration', value: `${ttl} Minutes (Single Use)`, highlight: true },
      { label: 'Request IP', value: params.ipAddress || 'Verified Request' },
    ],
    outro: `If you did not request a password reset, you can safely ignore this email.<br/><br/>Direct link:<br/><span style="color:#94a3b8;word-break:break-all;">${escapeHtml(safeUrl)}</span>`,
    appUrl: params.appUrl,
  });

  const text = `ALGOEDIT PASSWORD RESET\n\nHello ${name},\nUse this single-use link (expires in ${ttl} minutes) to reset your password:\n${safeUrl}\n\nIf you did not request this, ignore this message.`;
  return { subject, html, text };
}

export function buildLoginAlertTemplate(params: {
  userName?: string;
  provider?: string;
  ipAddress?: string;
  timestamp?: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const name = params.userName || 'Member';
  const timeStr = params.timestamp || new Date().toUTCString();
  const provider = params.provider || 'Account Auth';
  const ip = params.ipAddress || 'Session Verified';
  const subject = 'New sign-in to your AlgoEdit account';

  const html = renderAlgoEditLayout({
    preheader: `New sign-in detected via ${provider}.`,
    badge: 'Security Alert',
    title: 'Successful Account Sign-In',
    intro: `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>Your AlgoEdit account was accessed successfully. Details of the session are shown below.`,
    metaRows: [
      { label: 'Sign-In Method', value: provider },
      { label: 'IP / Origin', value: ip },
      { label: 'Timestamp', value: timeStr, highlight: true },
    ],
    ctaLabel: 'Review Security Settings',
    ctaUrl: params.appUrl || DEFAULT_APP_URL,
    outro: 'If this was not you, reset your password immediately from Account Settings.',
    appUrl: params.appUrl,
  });

  const text = `ALGOEDIT SIGN-IN ALERT\n\nHello ${name},\nA new sign-in was recorded.\nMethod: ${provider}\nOrigin: ${ip}\nTime: ${timeStr}`;
  return { subject, html, text };
}

export function buildRazorpayConfirmationTemplate(params: {
  userName?: string;
  paymentId: string;
  orderId: string;
  amountINR: number;
  creditsAdded?: number;
  tierLabel?: string;
  itemType?: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const name = params.userName || 'Customer';
  const amountFormatted = `₹${Number(params.amountINR || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} INR`;
  const subject = `Payment Confirmed — ${amountFormatted} · AlgoEdit`;

  const rows: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'Payment ID', value: params.paymentId },
    { label: 'Order Reference', value: params.orderId },
    { label: 'Amount Paid', value: amountFormatted, highlight: true },
  ];
  if (params.tierLabel) {
    rows.push({ label: 'Plan / Item', value: params.tierLabel });
  }
  if (typeof params.creditsAdded === 'number' && params.creditsAdded > 0) {
    rows.push({ label: 'AI Credits Added', value: `+${params.creditsAdded.toLocaleString()} Credits`, highlight: true });
  }

  const html = renderAlgoEditLayout({
    preheader: `Your Razorpay payment of ${amountFormatted} for AlgoEdit was verified.`,
    badge: 'Payment Receipt',
    title: 'Razorpay Payment Confirmed',
    intro: `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>Your payment to <strong>AlgoEdit</strong> has been verified via Razorpay and applied to your account.`,
    metaRows: rows,
    ctaLabel: 'Open Billing Portal',
    ctaUrl: params.appUrl || DEFAULT_APP_URL,
    outro: 'Thank you for building with AlgoEdit. Keep this email for your billing records.',
    appUrl: params.appUrl,
  });

  const text = `ALGOEDIT PAYMENT RECEIPT\n\nHello ${name},\nYour Razorpay payment has been verified.\nPayment ID: ${params.paymentId}\nOrder ID: ${params.orderId}\nAmount: ${amountFormatted}\n${params.tierLabel ? `Plan: ${params.tierLabel}\n` : ''}${params.creditsAdded ? `Credits Added: +${params.creditsAdded}\n` : ''}`;
  return { subject, html, text };
}

export function buildSubscriptionStatusTemplate(params: {
  userName?: string;
  planName: string;
  status: 'PURCHASED' | 'RENEWED' | 'CANCELLED' | 'PAYMENT_FAILED' | 'SUSPENDED' | 'EXPIRED' | 'UPDATED';
  amount?: number;
  currency?: string;
  credits?: number;
  nextBillingDate?: string;
  reason?: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const name = params.userName || 'Member';
  const statusTitles: Record<typeof params.status, { badge: string; title: string; subject: string; summary: string }> = {
    PURCHASED: {
      badge: 'Subscription Active',
      title: `${params.planName} Plan Activated`,
      subject: `Subscription Activated: ${params.planName} — AlgoEdit`,
      summary: `Your <strong>${escapeHtml(params.planName)}</strong> subscription is now active and your workspace limits have been updated.`,
    },
    RENEWED: {
      badge: 'Renewal Confirmed',
      title: `${params.planName} Subscription Renewed`,
      subject: `Subscription Renewed: ${params.planName} — AlgoEdit`,
      summary: `Your <strong>${escapeHtml(params.planName)}</strong> subscription renewed cleanly for your next billing period.`,
    },
    UPDATED: {
      badge: 'Plan Updated',
      title: 'Subscription Settings Updated',
      subject: `Subscription Updated: ${params.planName} — AlgoEdit`,
      summary: `Your subscription changes for <strong>${escapeHtml(params.planName)}</strong> have been synchronized.`,
    },
    CANCELLED: {
      badge: 'Cancelled',
      title: 'Subscription Cancellation Confirmed',
      subject: `Subscription Cancelled: ${params.planName} — AlgoEdit`,
      summary: `Your <strong>${escapeHtml(params.planName)}</strong> subscription has been cancelled. Your remaining active access continues until the end of your current period.`,
    },
    PAYMENT_FAILED: {
      badge: 'Action Required',
      title: 'Subscription Payment Failed',
      subject: `Payment Failed for ${params.planName} — Action Required`,
      summary: `We could not process the latest payment for your <strong>${escapeHtml(params.planName)}</strong> plan. Please update your payment method to avoid service interruption.`,
    },
    SUSPENDED: {
      badge: 'Suspended',
      title: 'Subscription Temporarily Suspended',
      subject: `Subscription Suspended: ${params.planName} — AlgoEdit`,
      summary: `Your <strong>${escapeHtml(params.planName)}</strong> subscription is temporarily suspended pending billing verification.`,
    },
    EXPIRED: {
      badge: 'Expired',
      title: 'Subscription Expired',
      subject: `Your ${params.planName} Subscription Has Expired — AlgoEdit`,
      summary: `Your <strong>${escapeHtml(params.planName)}</strong> subscription has expired and your account has reverted to the Explorer tier. Your projects remain intact.`,
    },
  };

  const cfg = statusTitles[params.status];
  const rows: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'Plan', value: params.planName },
    { label: 'Status', value: params.status, highlight: true },
  ];
  if (typeof params.amount === 'number' && params.amount > 0) {
    rows.push({ label: 'Amount', value: `${params.amount.toFixed(2)} ${params.currency || 'INR'}` });
  }
  if (typeof params.credits === 'number' && params.credits > 0) {
    rows.push({ label: 'Credits Included', value: `${params.credits.toLocaleString()} Credits`, highlight: true });
  }
  if (params.nextBillingDate) {
    rows.push({ label: 'Cycle Date', value: params.nextBillingDate });
  }
  if (params.reason) {
    rows.push({ label: 'Details', value: params.reason });
  }

  const html = renderAlgoEditLayout({
    preheader: cfg.subject,
    badge: cfg.badge,
    title: cfg.title,
    intro: `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>${cfg.summary}`,
    metaRows: rows,
    ctaLabel: 'Manage Subscription',
    ctaUrl: params.appUrl || DEFAULT_APP_URL,
    appUrl: params.appUrl,
  });

  const text = `${cfg.title}\n\nHello ${name},\nPlan: ${params.planName}\nStatus: ${params.status}\n${params.nextBillingDate ? `Cycle Date: ${params.nextBillingDate}\n` : ''}${params.reason ? `Details: ${params.reason}\n` : ''}`;
  return { subject: cfg.subject, html, text };
}

export function buildCreditBalanceTemplate(params: {
  userName?: string;
  creditsDelta: number;
  newBalance: number;
  eventType: 'PURCHASE' | 'BONUS' | 'LOW_BALANCE' | 'EXHAUSTED' | 'ADJUSTMENT';
  reason?: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const name = params.userName || 'Creator';
  const isExhausted = params.eventType === 'EXHAUSTED' || params.newBalance <= 0;
  const isLow = !isExhausted && params.eventType === 'LOW_BALANCE';
  const subject = isExhausted
    ? 'Your AlgoEdit credits have been exhausted.'
    : isLow
      ? 'Your AlgoEdit credits are running low!'
      : `AI Credits Updated (+${Math.abs(params.creditsDelta).toLocaleString()} Credits) — AlgoEdit`;

  const html = renderAlgoEditLayout({
    preheader: `Current AlgoEdit balance: ${params.newBalance.toLocaleString()} AI credits.`,
    badge: isExhausted ? 'Credits Exhausted' : isLow ? 'Low Balance' : 'Credits Update',
    title: isExhausted
      ? 'Your AlgoEdit Credits Have Been Exhausted'
      : isLow
        ? 'Your AlgoEdit Credits Are Running Low'
        : 'AI Credits Added to Your Wallet',
    intro: isExhausted
      ? `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>Your AlgoEdit AI credit balance has reached 0. Top up credits anytime to resume generating images, videos, cinema scenes, and neural edits.`
      : isLow
        ? `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>Your AI compute balance is running low (${params.newBalance.toLocaleString()} remaining). Top up credits anytime to keep generating without interruption.`
        : `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>Your AlgoEdit AI credit balance has been updated.`,
    metaRows: [
      ...(params.creditsDelta !== 0
        ? [{ label: 'Credit Change', value: `${params.creditsDelta >= 0 ? '+' : ''}${params.creditsDelta.toLocaleString()} Credits` }]
        : []),
      { label: 'Updated Balance', value: `${params.newBalance.toLocaleString()} Credits`, highlight: true },
      ...(params.reason ? [{ label: 'Source', value: params.reason }] : []),
    ],
    ctaLabel: isExhausted || isLow ? 'Top Up Credits' : 'Launch Studio',
    ctaUrl: params.appUrl || DEFAULT_APP_URL,
    appUrl: params.appUrl,
  });

  const text = `${subject}\n\nHello ${name},\nUpdated Balance: ${params.newBalance} Credits\n${params.reason ? `Source: ${params.reason}\n` : ''}`;
  return { subject, html, text };
}

export function buildMarketplaceOrderTemplate(params: {
  recipientName?: string;
  role: 'BUYER' | 'CREATOR';
  itemName: string;
  counterpartyName?: string;
  amount: number;
  currency?: string;
  transactionId: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const name = params.recipientName || (params.role === 'CREATOR' ? 'Creator' : 'Buyer');
  const curr = params.currency || 'INR';
  const isSale = params.role === 'CREATOR';
  const subject = isSale
    ? `New Marketplace Sale: "${params.itemName}" — AlgoEdit`
    : `Marketplace Purchase Confirmed: "${params.itemName}" — AlgoEdit`;

  const html = renderAlgoEditLayout({
    preheader: subject,
    badge: isSale ? 'Creator Sale' : 'Marketplace Order',
    title: isSale ? 'You Made a Marketplace Sale' : 'Marketplace Asset Unlocked',
    intro: isSale
      ? `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>Your creation <strong>${escapeHtml(params.itemName)}</strong> was purchased on the AlgoEdit Creator Marketplace.`
      : `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>Your purchase of <strong>${escapeHtml(params.itemName)}</strong> is confirmed and ready in your library.`,
    metaRows: [
      { label: 'Asset / Preset', value: params.itemName },
      { label: isSale ? 'Buyer' : 'Creator', value: params.counterpartyName || 'AlgoEdit Member' },
      { label: isSale ? 'Gross Sale Amount' : 'Total Paid', value: `${Number(params.amount || 0).toFixed(2)} ${curr}`, highlight: true },
      { label: 'Transaction ID', value: params.transactionId },
    ],
    ctaLabel: isSale ? 'View Creator Earnings' : 'Open My Library',
    ctaUrl: params.appUrl || DEFAULT_APP_URL,
    appUrl: params.appUrl,
  });

  const text = `${subject}\n\nHello ${name},\nAsset: ${params.itemName}\nAmount: ${Number(params.amount || 0).toFixed(2)} ${curr}\nTransaction ID: ${params.transactionId}`;
  return { subject, html, text };
}

export function buildCreatorPayoutTemplate(params: {
  creatorName?: string;
  payoutId: string;
  amount: number;
  currency?: string;
  status: 'INITIATED' | 'PROCESSING' | 'PAID' | 'FAILED';
  destinationLabel?: string;
  eta?: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const name = params.creatorName || 'Creator';
  const curr = params.currency || 'INR';
  const subject = `Creator Payout ${params.status}: ${Number(params.amount || 0).toFixed(2)} ${curr} — AlgoEdit`;

  const html = renderAlgoEditLayout({
    preheader: `Payout ${params.payoutId} status: ${params.status}.`,
    badge: 'Creator Payout',
    title: `Creator Payout ${params.status}`,
    intro: `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>Here is the latest update on your AlgoEdit creator earnings withdrawal.`,
    metaRows: [
      { label: 'Payout ID', value: params.payoutId },
      { label: 'Payout Amount', value: `${Number(params.amount || 0).toFixed(2)} ${curr}`, highlight: true },
      { label: 'Status', value: params.status },
      ...(params.destinationLabel ? [{ label: 'Destination', value: params.destinationLabel }] : []),
      ...(params.eta ? [{ label: 'Estimated Arrival', value: params.eta }] : []),
    ],
    ctaLabel: 'Open Creator Dashboard',
    ctaUrl: params.appUrl || DEFAULT_APP_URL,
    appUrl: params.appUrl,
  });

  const text = `${subject}\n\nHello ${name},\nPayout ID: ${params.payoutId}\nAmount: ${Number(params.amount || 0).toFixed(2)} ${curr}\nStatus: ${params.status}\n${params.eta ? `ETA: ${params.eta}\n` : ''}`;
  return { subject, html, text };
}

export function buildTeamInvitationTemplate(params: {
  senderName: string;
  teamName: string;
  role: string;
  inviteCode: string;
  joinUrl?: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const safeJoinUrl = sanitizeEmailUrl(params.joinUrl, params.appUrl || DEFAULT_APP_URL);
  const subject = `${params.senderName} invited you to join "${params.teamName}" on AlgoEdit`;

  const html = renderAlgoEditLayout({
    preheader: `Join ${params.teamName} as ${params.role} on AlgoEdit AI Studio.`,
    badge: 'Team Invite',
    title: `Collaborate on "${params.teamName}"`,
    intro: `<strong>${escapeHtml(params.senderName)}</strong> has invited you to join the <strong>${escapeHtml(params.teamName)}</strong> workspace on AlgoEdit AI Studio as a <strong>${escapeHtml(params.role)}</strong>.`,
    metaRows: [
      { label: 'Workspace', value: params.teamName },
      { label: 'Assigned Role', value: params.role },
      { label: 'Invitation ID', value: params.inviteCode, highlight: true },
    ],
    ctaLabel: 'Accept Team Invitation',
    ctaUrl: safeJoinUrl,
    outro: 'Sign in with this email address inside AlgoEdit Team Management to accept your invitation.',
    appUrl: params.appUrl,
  });

  const text = `ALGOEDIT TEAM INVITATION\n\n${params.senderName} invited you to join "${params.teamName}" as ${params.role}.\nInvitation Code: ${params.inviteCode}\nJoin here: ${safeJoinUrl}`;
  return { subject, html, text };
}

export function buildSecurityNotificationTemplate(params: {
  userName?: string;
  title: string;
  summary: string;
  ipAddress?: string;
  actionLabel?: string;
  actionUrl?: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const name = params.userName || 'Member';
  const subject = `Security Notice: ${params.title} — AlgoEdit`;

  const html = renderAlgoEditLayout({
    preheader: params.title,
    badge: 'Security Notice',
    title: params.title,
    intro: `Hello <strong>${escapeHtml(name)}</strong>,<br/><br/>${escapeHtml(params.summary)}`,
    metaRows: [
      { label: 'Timestamp', value: new Date().toUTCString() },
      ...(params.ipAddress ? [{ label: 'IP Address', value: params.ipAddress, highlight: true }] : []),
    ],
    ctaLabel: params.actionLabel || 'Review Account Security',
    ctaUrl: params.actionUrl || params.appUrl || DEFAULT_APP_URL,
    outro: 'If you recognize this activity, no further action is needed. Otherwise, update your credentials immediately.',
    appUrl: params.appUrl,
  });

  const text = `ALGOEDIT SECURITY NOTICE: ${params.title}\n\nHello ${name},\n${params.summary}\nTime: ${new Date().toUTCString()}`;
  return { subject, html, text };
}

export function buildSupportConfirmationTemplate(params: {
  userName: string;
  ticketId: string;
  subjectText: string;
  messageText: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const subject = `Support Request Received [${params.ticketId}] — AlgoEdit`;
  const bodyHtml = `
    <div style="background-color:#060913;border:1px solid #1E293B;border-radius:10px;padding:16px;margin:16px 0;font-size:13px;line-height:1.6;color:#CBD5E1;">
      <div style="font-size:10px;font-family:'SFMono-Regular',Consolas,monospace;text-transform:uppercase;letter-spacing:0.1em;color:#64748B;margin-bottom:6px;">Your Message</div>
      ${escapeHtml(params.messageText).replace(/\n/g, '<br/>')}
    </div>`;

  const html = renderAlgoEditLayout({
    preheader: `We received your support request (${params.ticketId}).`,
    badge: 'Support Ticket',
    title: 'We Received Your Support Request',
    intro: `Hello <strong>${escapeHtml(params.userName)}</strong>,<br/><br/>Thank you for contacting AlgoEdit Support. Our team has logged your request and will reply directly to your email address.`,
    bodyHtml,
    metaRows: [
      { label: 'Ticket ID', value: params.ticketId, highlight: true },
      { label: 'Topic', value: params.subjectText },
    ],
    appUrl: params.appUrl,
  });

  const text = `ALGOEDIT SUPPORT TICKET ${params.ticketId}\n\nHello ${params.userName},\nWe received your request regarding "${params.subjectText}".\n\nMessage:\n${params.messageText}`;
  return { subject, html, text };
}

export function buildSupportInternalAlertTemplate(params: {
  ticketId: string;
  fromName: string;
  fromEmail: string;
  subjectText: string;
  messageText: string;
  appUrl?: string;
}): RenderedEmailTemplate {
  const subject = `[Support ${params.ticketId}] ${params.subjectText} — from ${params.fromName}`;
  const bodyHtml = `
    <div style="background-color:#060913;border:1px solid #1E293B;border-radius:10px;padding:16px;margin:16px 0;font-size:13px;line-height:1.6;color:#E2E8F0;">
      ${escapeHtml(params.messageText).replace(/\n/g, '<br/>')}
    </div>`;

  const html = renderAlgoEditLayout({
    preheader: `Support inquiry from ${params.fromEmail}`,
    badge: 'Support Inbox',
    title: `New Support Inquiry (${params.ticketId})`,
    intro: `Submitted via the AlgoEdit Contact & Support endpoint.`,
    bodyHtml,
    metaRows: [
      { label: 'Ticket ID', value: params.ticketId, highlight: true },
      { label: 'Sender Name', value: params.fromName },
      { label: 'Sender Email', value: params.fromEmail },
      { label: 'Subject', value: params.subjectText },
    ],
    appUrl: params.appUrl,
  });

  const text = `NEW SUPPORT TICKET ${params.ticketId}\nFrom: ${params.fromName} <${params.fromEmail}>\nSubject: ${params.subjectText}\n\n${params.messageText}`;
  return { subject, html, text };
}
