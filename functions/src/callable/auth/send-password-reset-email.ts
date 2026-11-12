import { getAuth } from "firebase-admin/auth";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { logger } from "firebase-functions/v2";

import { APP_URL, callableOptions } from "../../config";
import { buildInAppActionUrl } from "../../lib/action-links";
import {
  EmailQuotaError,
  markEmailQuotaExhausted,
  reserveEmailSlot,
} from "../../lib/email/quota";
import { sendEmail } from "../../lib/email/send";
import { passwordResetEmailTemplate } from "../../lib/email/templates";
import { enforceRateLimit, getClientIp } from "../../lib/rate-limit";

interface SendPasswordResetEmailData {
  email: unknown;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// The longest valid email address (RFC 5321), as the app's forms allow.
const MAX_EMAIL = 254;

/**
 * Public callable (used from /forgot-password while signed out). Generates a
 * Firebase password-reset oobCode, rewrites the link to the in-app
 * /auth/action handler, and emails it over SMTP. Always returns
 * { submitted: true } so it never reveals whether an account exists.
 */
export const sendPasswordResetEmail = onCall<SendPasswordResetEmailData>(
  callableOptions,
  async (request) => {
    // A non-string or over-long value is refused like a malformed address
    // (a non-string used to crash into an "internal" error).
    const raw = request.data?.email;
    const email =
      typeof raw === "string" && raw.length <= MAX_EMAIL
        ? raw.trim().toLowerCase()
        : "";
    if (!email || !EMAIL_REGEX.test(email)) {
      throw new HttpsError(
        "invalid-argument",
        "A valid email address is required.",
      );
    }

    // Throttle abuse: cap per-IP (catches spraying many addresses) and
    // per-address (caps repeated requests to one inbox). Applied before any
    // existence check so it never leaks whether the account exists.
    await enforceRateLimit({
      key: `pwreset_ip_${getClientIp(request)}`,
      max: 15,
      windowSec: 3600,
    });
    await enforceRateLimit({
      key: `pwreset_email_${email}`,
      max: 5,
      windowSec: 3600,
    });

    // Over the daily email budget (or Resend's quota): tell the client to ask
    // Firebase Auth for its built-in reset email. Checked before the account
    // lookup, so every address gets the same answer.
    if (!(await reserveEmailSlot())) return { submitted: true, fallback: true };

    try {
      const user = await getAuth()
        .getUserByEmail(email)
        .catch(() => null);

      if (user) {
        const firebaseLink = await getAuth().generatePasswordResetLink(email, {
          url: `${APP_URL}/login`,
          handleCodeInApp: true,
        });
        const resetUrl = buildInAppActionUrl(firebaseLink, APP_URL);
        const { subject, html, text } = passwordResetEmailTemplate(resetUrl);
        await sendEmail({ to: email, subject, html, text });
      }
    } catch (err) {
      if (err instanceof EmailQuotaError) {
        await markEmailQuotaExhausted(err);
        return { submitted: true, fallback: true };
      }
      // Swallow errors so the response is identical whether or not the email
      // exists (prevents account enumeration). Failures are logged for ops.
      logger.error("[sendPasswordResetEmail] failed to send:", err);
    }

    return { submitted: true };
  },
);
