export interface WelcomeEmailParams {
  fullName: string;
  departmentName?: string;
  appUrl: string;
  flyerUrl: string;
}

export interface AnnouncementEmailParams {
  recipientName?: string;
  subject: string;
  message: string;
  appUrl: string;
  flyerUrl: string;
}

/**
 * Primary-inbox-optimized HTML email with the flyer right at the top.
 * Deliberately single-column, lightweight, conversational, and free of
 * bulk-marketing triggers so Gmail routes it to Primary instead of Promotions.
 */
export function buildWelcomeEmail(params: WelcomeEmailParams) {
  const firstName = params.fullName.trim().split(' ')[0] || 'there';
  const deptText = params.departmentName ? ` (${params.departmentName})` : '';
  const subject = `Welcome to UniConnect, ${firstName}`;

  const text = [
    `Hi ${firstName},`,
    '',
    `Welcome to UniConnect${deptText} at UNIOSUN — Meet • Learn • Belong.`,
    '',
    `Your student account is ready. You can now explore 430+ UNIOSUN lecture notes and past questions, discover coursemates across every level, and chat with your campus matches.`,
    '',
    `Open UniConnect: ${params.appUrl}/home`,
    '',
    `See you on campus,`,
    `UniConnect Team`,
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171525;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#ffffff;">
    <tr>
      <td align="center" style="padding:24px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;">
          <!-- Flyer / Brand Banner at the very top -->
          <tr>
            <td style="padding-bottom:24px;">
              <img
                src="${params.flyerUrl}"
                alt="UniConnect — Meet, Learn, Belong at UNIOSUN"
                width="560"
                style="display:block;width:100%;max-width:560px;height:auto;border-radius:16px;border:1px solid #ece8ff;"
              />
            </td>
          </tr>

          <!-- Clean personal-style body -->
          <tr>
            <td style="font-size:15px;line-height:1.65;color:#171525;">
              <p style="margin:0 0 14px 0;">Hi ${firstName},</p>
              <p style="margin:0 0 14px 0;">
                Welcome to <strong>UniConnect</strong>${deptText}. Your UNIOSUN student profile is now live.
              </p>
              <p style="margin:0 0 14px 0;">
                Inside the app, you can connect with coursemates across 100L–600L, read 430+ UNIOSUN past questions and lecture notes with our Study AI, and chat or video call your campus matches.
              </p>
              <p style="margin:22px 0;">
                <a
                  href="${params.appUrl}/home"
                  style="display:inline-block;background-color:#6c5ce7;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:999px;"
                >Open UniConnect</a>
              </p>
              <p style="margin:20px 0 0 0;color:#65607c;font-size:14px;">
                See you on campus,<br />
                <strong style="color:#171525;">UniConnect Team</strong> · UNIOSUN
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}

export function buildAnnouncementEmail(params: AnnouncementEmailParams) {
  const greeting = params.recipientName ? `Hi ${params.recipientName.split(' ')[0]},` : 'Hi there,';
  const text = `${greeting}\n\n${params.message}\n\nOpen UniConnect: ${params.appUrl}\n\n— UniConnect Team`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${params.subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171525;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#ffffff;">
    <tr>
      <td align="center" style="padding:24px 16px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;">
          <tr>
            <td style="padding-bottom:24px;">
              <img
                src="${params.flyerUrl}"
                alt="UniConnect — UNIOSUN"
                width="560"
                style="display:block;width:100%;max-width:560px;height:auto;border-radius:16px;border:1px solid #ece8ff;"
              />
            </td>
          </tr>
          <tr>
            <td style="font-size:15px;line-height:1.65;color:#171525;">
              <p style="margin:0 0 14px 0;">${greeting}</p>
              <p style="margin:0 0 18px 0;white-space:pre-line;">${params.message}</p>
              <p style="margin:22px 0;">
                <a
                  href="${params.appUrl}"
                  style="display:inline-block;background-color:#6c5ce7;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:12px 24px;border-radius:999px;"
                >Open UniConnect</a>
              </p>
              <p style="margin:20px 0 0 0;color:#65607c;font-size:14px;">
                — <strong style="color:#171525;">UniConnect Team</strong>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject: params.subject, html, text };
}
