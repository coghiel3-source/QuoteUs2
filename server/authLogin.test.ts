import { test, describe } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import bcrypt from "bcryptjs";
import {
  createLoginHandler,
  verifyStoredPassword,
  type LoginUserRecord,
  type OtpRoleSetting,
} from "./authLogin";

function safeUser(user: any) {
  if (!user) return user;
  const {
    password,
    resetToken,
    resetTokenExpiry,
    twoFactorSecret,
    twoFactorCode,
    twoFactorCodeExpiry,
    ...safe
  } = user;
  return safe;
}

async function withLoginServer(
  options: {
    users: LoginUserRecord[];
    otpSettings?: OtpRoleSetting[];
    sendEmailResult?: boolean;
  },
  run: (ctx: {
    baseUrl: string;
    updatedUsers: Array<{ id: string; data: Record<string, any> }>;
    sentEmails: Array<{ to: string; subject: string; html: string }>;
  }) => Promise<void>
) {
  const updatedUsers: Array<{ id: string; data: Record<string, any> }> = [];
  const sentEmails: Array<{ to: string; subject: string; html: string }> = [];

  const app = express();
  app.use(express.json());
  app.post(
    "/api/auth/login",
    createLoginHandler({
      getUserByEmail: async (email) => options.users.find((u) => u.email === email),
      updateUser: async (id, data) => {
        updatedUsers.push({ id, data });
        return { id, ...data };
      },
      getAllOtpSettings: async () => options.otpSettings ?? [],
      sendEmail: async (opts) => {
        sentEmails.push({ to: opts.to, subject: opts.subject, html: opts.html });
        return options.sendEmailResult ?? true;
      },
      safeUser,
    })
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
  const address = server.address();
  assert(address && typeof address === "object");
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    await run({ baseUrl, updatedUsers, sentEmails });
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }
}

async function postLogin(baseUrl: string, body: Record<string, any>) {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await response.json();
  return { status: response.status, body: json };
}

describe("verifyStoredPassword", () => {
  test("rejects missing, empty, whitespace, and non-string supplied passwords", async () => {
    const hash = await bcrypt.hash("secret123", 4);
    for (const bad of [undefined, null, "", "   ", 123, {}, []]) {
      const result = await verifyStoredPassword(bad, hash);
      assert.deepEqual(result, { ok: false, reason: "missing_password" });
    }
  });

  test("rejects passwordless stored credentials", async () => {
    for (const stored of [undefined, null, "", "   "]) {
      const result = await verifyStoredPassword("any-password", stored);
      assert.deepEqual(result, { ok: false, reason: "passwordless_account" });
    }
  });

  test("verifies bcrypt hashes and rejects malformed bcrypt hashes", async () => {
    const hash = await bcrypt.hash("correct-horse", 4);
    assert.deepEqual(await verifyStoredPassword("correct-horse", hash), { ok: true });
    assert.deepEqual(await verifyStoredPassword("wrong-horse", hash), {
      ok: false,
      reason: "invalid_password",
    });
    assert.deepEqual(await verifyStoredPassword("anything", "$2b$10$not-a-valid-hash"), {
      ok: false,
      reason: "invalid_password",
    });
  });

  test("verifies legacy plaintext passwords", async () => {
    assert.deepEqual(await verifyStoredPassword("legacyPass", "legacyPass"), { ok: true });
    assert.deepEqual(await verifyStoredPassword("wrongPass", "legacyPass"), {
      ok: false,
      reason: "invalid_password",
    });
  });
});

describe("POST /api/auth/login", () => {
  test("rejects missing, empty, whitespace, and non-string passwords without issuing OTP or returning user data", async () => {
    const passwordHash = await bcrypt.hash("adminPass123", 4);
    const adminUser: LoginUserRecord = {
      id: "u-admin",
      name: "Admin",
      email: "admin@quoteus.ca",
      role: "admin",
      status: "active",
      password: passwordHash,
      twoFactorEnabled: true,
    };

    await withLoginServer({ users: [adminUser] }, async ({ baseUrl, updatedUsers, sentEmails }) => {
      const payloads: Array<Record<string, any>> = [
        { email: "admin@quoteus.ca", role: "admin" },
        { email: "admin@quoteus.ca", role: "admin", password: "" },
        { email: "admin@quoteus.ca", role: "admin", password: "   " },
        { email: "admin@quoteus.ca", role: "admin", password: null },
        { email: "admin@quoteus.ca", role: "admin", password: 123456 },
      ];

      for (const payload of payloads) {
        const res = await postLogin(baseUrl, payload);
        assert.equal(res.status, 400);
        assert.equal(res.body.error, "Password is required");
        assert.equal(res.body.id, undefined);
        assert.equal(res.body.email, undefined);
        assert.equal(res.body.twoFactorRequired, undefined);
      }

      assert.equal(updatedUsers.length, 0);
      assert.equal(sentEmails.length, 0);
    });
  });

  test("rejects missing email", async () => {
    await withLoginServer({ users: [] }, async ({ baseUrl }) => {
      const res = await postLogin(baseUrl, { password: "secret" });
      assert.equal(res.status, 400);
      assert.equal(res.body.error, "Email is required");
    });
  });

  test("rejects passwordless Google OAuth and non-Google accounts with safe recovery guidance", async () => {
    const googleCustomer: LoginUserRecord = {
      id: "u-google",
      name: "Google Customer",
      email: "google-user@example.com",
      role: "customer",
      status: "active",
      password: "",
      googleId: "google-sub-123",
      twoFactorEnabled: true,
    };
    const passwordlessBroker: LoginUserRecord = {
      id: "u-nopass",
      name: "No Password Broker",
      email: "nopass@quoteus.ca",
      role: "broker",
      status: "active",
      password: null,
      twoFactorEnabled: true,
    };

    await withLoginServer(
      { users: [googleCustomer, passwordlessBroker] },
      async ({ baseUrl, updatedUsers, sentEmails }) => {
        const googleRes = await postLogin(baseUrl, {
          email: "google-user@example.com",
          role: "customer",
          password: "any-password",
        });
        assert.equal(googleRes.status, 401);
        assert.match(googleRes.body.error, /Google Sign-In/i);
        assert.match(googleRes.body.error, /Forgot Password/i);
        assert.equal(googleRes.body.recoveryPath, "/forgot-password");
        assert.equal(googleRes.body.id, undefined);
        assert.equal(googleRes.body.twoFactorRequired, undefined);

        const brokerRes = await postLogin(baseUrl, {
          email: "nopass@quoteus.ca",
          role: "broker",
          password: "any-password",
        });
        assert.equal(brokerRes.status, 401);
        assert.match(brokerRes.body.error, /Forgot Password/i);
        assert.equal(brokerRes.body.recoveryPath, "/forgot-password");
        assert.equal(brokerRes.body.id, undefined);
        assert.equal(brokerRes.body.twoFactorRequired, undefined);

        assert.equal(updatedUsers.length, 0);
        assert.equal(sentEmails.length, 0);
      }
    );
  });

  test("rejects wrong passwords and authenticates valid hashed and legacy plaintext passwords", async () => {
    const hashed = await bcrypt.hash("hashedSecret!", 4);
    const users: LoginUserRecord[] = [
      {
        id: "u-hashed",
        name: "Hashed Broker",
        email: "hashed@quoteus.ca",
        role: "broker",
        status: "active",
        password: hashed,
        twoFactorEnabled: false,
      },
      {
        id: "u-legacy",
        name: "Legacy Broker",
        email: "legacy@quoteus.ca",
        role: "broker",
        status: "active",
        password: "legacySecret!",
        twoFactorEnabled: false,
      },
    ];

    await withLoginServer({ users }, async ({ baseUrl, updatedUsers, sentEmails }) => {
      const wrongHashed = await postLogin(baseUrl, {
        email: "hashed@quoteus.ca",
        role: "broker",
        password: "wrongPassword",
      });
      assert.equal(wrongHashed.status, 401);
      assert.equal(wrongHashed.body.error, "Invalid password");
      assert.equal(wrongHashed.body.id, undefined);

      const wrongLegacy = await postLogin(baseUrl, {
        email: "legacy@quoteus.ca",
        role: "broker",
        password: "wrongPassword",
      });
      assert.equal(wrongLegacy.status, 401);
      assert.equal(wrongLegacy.body.error, "Invalid password");
      assert.equal(wrongLegacy.body.id, undefined);

      const okHashed = await postLogin(baseUrl, {
        email: "hashed@quoteus.ca",
        role: "broker",
        password: "hashedSecret!",
      });
      assert.equal(okHashed.status, 200);
      assert.equal(okHashed.body.id, "u-hashed");
      assert.equal(okHashed.body.password, undefined);

      const okLegacy = await postLogin(baseUrl, {
        email: "legacy@quoteus.ca",
        role: "broker",
        password: "legacySecret!",
      });
      assert.equal(okLegacy.status, 200);
      assert.equal(okLegacy.body.id, "u-legacy");
      assert.equal(okLegacy.body.password, undefined);

      assert.equal(updatedUsers.length, 0);
      assert.equal(sentEmails.length, 0);
    });
  });

  test("preserves role and account status policies and blocks OTP issuance on rejected logins", async () => {
    const hash = await bcrypt.hash("validPass123", 4);
    const users: LoginUserRecord[] = [
      {
        id: "u-active-broker",
        name: "Active Broker",
        email: "active@quoteus.ca",
        role: "broker",
        status: "active",
        password: hash,
        twoFactorEnabled: true,
      },
      {
        id: "u-pending",
        name: "Pending Broker",
        email: "pending@quoteus.ca",
        role: "broker",
        status: "pending",
        password: hash,
        twoFactorEnabled: true,
      },
      {
        id: "u-paused",
        name: "Paused Broker",
        email: "paused@quoteus.ca",
        role: "broker",
        status: "paused",
        password: hash,
        twoFactorEnabled: true,
      },
      {
        id: "u-denied",
        name: "Denied Broker",
        email: "denied@quoteus.ca",
        role: "broker",
        status: "denied",
        password: hash,
        twoFactorEnabled: true,
      },
      {
        id: "u-cancelled",
        name: "Cancelled Broker",
        email: "cancelled@quoteus.ca",
        role: "broker",
        status: "cancelled",
        password: hash,
        twoFactorEnabled: true,
      },
    ];

    await withLoginServer({ users }, async ({ baseUrl, updatedUsers, sentEmails }) => {
      // Wrong role with valid password -> 403 Invalid role, no OTP
      const wrongRole = await postLogin(baseUrl, {
        email: "active@quoteus.ca",
        role: "admin",
        password: "validPass123",
      });
      assert.equal(wrongRole.status, 403);
      assert.equal(wrongRole.body.error, "Invalid role");
      assert.equal(wrongRole.body.id, undefined);
      assert.equal(wrongRole.body.twoFactorRequired, undefined);

      // Wrong role with wrong password -> 401 Invalid password (password checked first)
      const wrongRoleAndPass = await postLogin(baseUrl, {
        email: "active@quoteus.ca",
        role: "admin",
        password: "wrongPassword",
      });
      assert.equal(wrongRoleAndPass.status, 401);
      assert.equal(wrongRoleAndPass.body.error, "Invalid password");

      // Inactive accounts -> 403 with status-specific message, no OTP, no user data
      const pendingRes = await postLogin(baseUrl, {
        email: "pending@quoteus.ca",
        role: "broker",
        password: "validPass123",
      });
      assert.equal(pendingRes.status, 403);
      assert.match(pendingRes.body.error, /pending approval/i);
      assert.equal(pendingRes.body.id, undefined);

      const pausedRes = await postLogin(baseUrl, {
        email: "paused@quoteus.ca",
        role: "broker",
        password: "validPass123",
      });
      assert.equal(pausedRes.status, 403);
      assert.match(pausedRes.body.error, /temporarily paused/i);
      assert.equal(pausedRes.body.id, undefined);

      const deniedRes = await postLogin(baseUrl, {
        email: "denied@quoteus.ca",
        role: "broker",
        password: "validPass123",
      });
      assert.equal(deniedRes.status, 403);
      assert.match(deniedRes.body.error, /deactivated/i);
      assert.equal(deniedRes.body.id, undefined);

      const cancelledRes = await postLogin(baseUrl, {
        email: "cancelled@quoteus.ca",
        role: "broker",
        password: "validPass123",
      });
      assert.equal(cancelledRes.status, 403);
      assert.match(cancelledRes.body.error, /deactivated/i);
      assert.equal(cancelledRes.body.id, undefined);

      assert.equal(updatedUsers.length, 0);
      assert.equal(sentEmails.length, 0);
    });
  });

  test("issues OTP only after valid credentials for protected users (per-user 2FA and role policy)", async () => {
    const hash = await bcrypt.hash("protectedPass!", 4);
    const adminUser: LoginUserRecord = {
      id: "u-admin-otp",
      name: "Protected Admin",
      email: "protected-admin@quoteus.ca",
      role: "admin",
      status: "active",
      password: hash,
      twoFactorEnabled: false,
      otpLastVerified: null,
    };
    const recentVerifiedManager: LoginUserRecord = {
      id: "u-mgr-recent",
      name: "Recent Manager",
      email: "recent-manager@quoteus.ca",
      role: "manager",
      status: "active",
      password: hash,
      twoFactorEnabled: false,
      otpLastVerified: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
    };

    const otpSettings: OtpRoleSetting[] = [
      { role: "admin", enabled: true, frequency: "always" },
      { role: "manager", enabled: true, frequency: "daily" },
    ];

    await withLoginServer(
      { users: [adminUser, recentVerifiedManager], otpSettings },
      async ({ baseUrl, updatedUsers, sentEmails }) => {
        // Wrong password on OTP-protected admin must not issue OTP
        const wrongPass = await postLogin(baseUrl, {
          email: "protected-admin@quoteus.ca",
          role: "admin",
          password: "wrong!",
        });
        assert.equal(wrongPass.status, 401);
        assert.equal(updatedUsers.length, 0);
        assert.equal(sentEmails.length, 0);

        // Valid password on OTP-protected admin issues OTP and returns challenge without user data
        const okAdmin = await postLogin(baseUrl, {
          email: "protected-admin@quoteus.ca",
          role: "admin",
          password: "protectedPass!",
        });
        assert.equal(okAdmin.status, 200);
        assert.deepEqual(okAdmin.body, { twoFactorRequired: true, userId: "u-admin-otp" });
        assert.equal(okAdmin.body.previewCode, undefined);
        assert.equal(updatedUsers.length, 1);
        assert.match(updatedUsers[0].data.twoFactorCode, /^\d{6}$/);
        assert.equal(sentEmails.length, 1);
        assert.equal(sentEmails[0].to, "protected-admin@quoteus.ca");

        // Manager verified within 24h under daily policy logs in directly
        const okMgr = await postLogin(baseUrl, {
          email: "recent-manager@quoteus.ca",
          role: "manager",
          password: "protectedPass!",
        });
        assert.equal(okMgr.status, 200);
        assert.equal(okMgr.body.id, "u-mgr-recent");
        assert.equal(okMgr.body.password, undefined);
        assert.equal(sentEmails.length, 1);
      }
    );
  });

  test("returns 503 when OTP email delivery fails without exposing code or user data", async () => {
    const hash = await bcrypt.hash("protectedPass!", 4);
    const user: LoginUserRecord = {
      id: "u-2fa",
      name: "2FA User",
      email: "2fa@quoteus.ca",
      role: "admin",
      status: "active",
      password: hash,
      twoFactorEnabled: true,
    };

    await withLoginServer(
      { users: [user], sendEmailResult: false },
      async ({ baseUrl }) => {
        const res = await postLogin(baseUrl, {
          email: "2fa@quoteus.ca",
          role: "admin",
          password: "protectedPass!",
        });
        assert.equal(res.status, 503);
        assert.match(res.body.error, /verification email/i);
        assert.equal(res.body.previewCode, undefined);
        assert.equal(res.body.id, undefined);
        assert.equal(res.body.twoFactorRequired, undefined);
      }
    );
  });
});
