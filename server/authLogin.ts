import crypto from "crypto";
import bcrypt from "bcryptjs";
import type { RequestHandler } from "express";

export interface LoginUserRecord {
  id: string;
  email: string;
  role: string;
  status: string;
  password?: string | null;
  googleId?: string | null;
  twoFactorEnabled?: boolean | null;
  otpLastVerified?: Date | string | null;
  [key: string]: any;
}

export interface OtpRoleSetting {
  role: string;
  enabled: boolean;
  frequency: string;
}

export interface LoginHandlerDeps {
  getUserByEmail: (email: string) => Promise<LoginUserRecord | undefined>;
  updateUser: (id: string, data: Record<string, any>) => Promise<any>;
  getAllOtpSettings: () => Promise<OtpRoleSetting[]>;
  sendEmail: (opts: {
    to: string;
    subject: string;
    html: string;
    deliveryTimeoutMs?: number;
  }) => Promise<boolean>;
  safeUser: (user: any) => any;
}

export type PasswordVerificationResult =
  | { ok: true }
  | { ok: false; reason: "missing_password" | "passwordless_account" | "invalid_password" };

const BCRYPT_HASH_PREFIX = /^\$2[aby]\$/;

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function verifyStoredPassword(
  suppliedPassword: unknown,
  storedPassword: unknown
): Promise<PasswordVerificationResult> {
  if (typeof suppliedPassword !== "string" || suppliedPassword.trim().length === 0) {
    return { ok: false, reason: "missing_password" };
  }

  if (typeof storedPassword !== "string" || storedPassword.trim().length === 0) {
    return { ok: false, reason: "passwordless_account" };
  }

  if (BCRYPT_HASH_PREFIX.test(storedPassword)) {
    try {
      const valid = await bcrypt.compare(suppliedPassword, storedPassword);
      return valid ? { ok: true } : { ok: false, reason: "invalid_password" };
    } catch {
      return { ok: false, reason: "invalid_password" };
    }
  }

  return constantTimeEquals(suppliedPassword, storedPassword)
    ? { ok: true }
    : { ok: false, reason: "invalid_password" };
}

export function getInactiveAccountError(status: string): string | null {
  if (status === "active") return null;
  if (status === "paused") {
    return "Your account has been temporarily paused. Please contact your administrator.";
  }
  if (status === "cancelled" || status === "denied") {
    return "Your account has been deactivated.";
  }
  return "Your account is pending approval.";
}

export function getPasswordlessRecoveryError(hasGoogleId: boolean): string {
  if (hasGoogleId) {
    return "This account uses Google Sign-In and does not have a password set. Sign in with Google or use Forgot Password to set a password.";
  }
  return "This account does not have a password set. Use Forgot Password to set a password or contact your administrator.";
}

export function createLoginHandler(deps: LoginHandlerDeps): RequestHandler {
  return async (req, res) => {
    try {
      const { email, role, password } = req.body ?? {};
      const normalizedEmail = typeof email === "string" ? email.trim() : "";

      if (!normalizedEmail) {
        return res.status(400).json({ error: "Email is required" });
      }

      if (typeof password !== "string" || password.trim().length === 0) {
        return res.status(400).json({ error: "Password is required" });
      }

      const user = await deps.getUserByEmail(normalizedEmail);

      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const passwordCheck = await verifyStoredPassword(password, user.password);
      if (!passwordCheck.ok) {
        if (passwordCheck.reason === "passwordless_account") {
          return res.status(401).json({
            error: getPasswordlessRecoveryError(Boolean(user.googleId)),
            recoveryPath: "/forgot-password",
          });
        }
        return res.status(401).json({ error: "Invalid password" });
      }

      if (role && user.role !== role) {
        return res.status(403).json({ error: "Invalid role" });
      }

      const statusError = getInactiveAccountError(user.status);
      if (statusError) {
        return res.status(403).json({ error: statusError });
      }

      // Determine if OTP is required: per-user 2FA OR admin role-based OTP policy
      let otpRequired = Boolean(user.twoFactorEnabled);

      if (!otpRequired) {
        // Check admin role-based OTP settings for this user's role
        const allOtpSettings = await deps.getAllOtpSettings();
        const roleSetting = allOtpSettings.find((s) => s.role === user.role);
        if (roleSetting?.enabled) {
          const lastVerified: Date | null = user.otpLastVerified
            ? new Date(user.otpLastVerified)
            : null;
          const now = new Date();
          if (!lastVerified) {
            otpRequired = true;
          } else {
            const msSince = now.getTime() - lastVerified.getTime();
            const hoursSince = msSince / (1000 * 60 * 60);
            if (roleSetting.frequency === "always") otpRequired = true;
            else if (roleSetting.frequency === "daily" && hoursSince >= 24) otpRequired = true;
            else if (roleSetting.frequency === "weekly" && hoursSince >= 168) otpRequired = true;
            else if (roleSetting.frequency === "monthly" && hoursSince >= 720) otpRequired = true;
          }
        }
      }

      if (otpRequired) {
        const otp = crypto.randomInt(100000, 1000000).toString();
        const expiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
        await deps.updateUser(user.id, { twoFactorCode: otp, twoFactorCodeExpiry: expiry });

        const emailHtml = `
          <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
            <h2 style="color:#1e3a5f;margin-bottom:8px">QuoteUs.ca — Login Verification</h2>
            <p style="color:#555;margin-bottom:20px">Use the code below to complete your sign-in. It expires in <strong>10 minutes</strong>.</p>
            <div style="background:#f0f4ff;border:2px solid #3b5bdb;border-radius:12px;padding:24px;text-align:center;margin-bottom:20px">
              <span style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#1e3a5f">${otp}</span>
            </div>
            <p style="color:#888;font-size:13px">If you did not attempt to log in, please ignore this email and consider changing your password.</p>
          </div>`;

        const sent = await deps.sendEmail({
          to: user.email,
          subject: "QuoteUs.ca — Your Login Code",
          html: emailHtml,
          deliveryTimeoutMs: 25000,
        });

        if (!sent) {
          return res.status(503).json({
            error:
              "We couldn't send your verification email. Please try again shortly. If this continues, contact QuoteUs support so they can check email delivery.",
          });
        }
        return res.json({ twoFactorRequired: true, userId: user.id });
      }

      return res.json(deps.safeUser(user));
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  };
}
