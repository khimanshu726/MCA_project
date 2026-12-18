import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

const sendMock = vi.fn(async () => ({ data: { id: "mail" }, error: null }));
vi.mock("resend", () => ({
  Resend: class {
    constructor() {
      this.emails = { send: sendMock };
    }
  },
}));

vi.mock("../config.js", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, appConfig: { ...actual.appConfig, resendApiKey: "re_test_key" } };
});

// The bearer token IS the set of claims, so each test can be anyone.
vi.mock("../config/firebaseAdmin.js", () => ({
  verifyFirebaseIdToken: vi.fn(async (token) => ({
    auth_time: Math.floor(Date.now() / 1000),
    ...JSON.parse(Buffer.from(token, "base64url").toString()),
  })),
  isFirebaseAdminConfigured: () => true,
}));

const { app } = await import("../index.js");
const { User } = await import("../models/User.js");
const { OTP } = await import("../models/OTP.js");
const { OTP_MAX_ATTEMPTS } = await import("../services/otpStore.js");
const { normalizeMobile } = await import("../utils/authHelpers.js");
const { normalizeMobileInput } = await import("../../src/utils/authDetection.js");

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri("account-security-test"));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

beforeEach(() => sendMock.mockClear());

afterEach(async () => {
  await User.deleteMany({});
  await OTP.deleteMany({});
});

const signIn = async (claims) => {
  const token = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const res = await request(app).get("/api/auth/customer/me").set("Authorization", `Bearer ${token}`);
  expect(res.statusCode).toBe(200);
  return res.body.user;
};

describe("admin sign-in codes", () => {
  const createAdmin = () =>
    User.create({ id: "adm", email: "owner@shop.test", password: bcrypt.hashSync("pw", 10), role: "admin" });
  const send = (email) => request(app).post("/api/auth/admin/email-otp/send").send({ email });
  const verify = (email, otp) => request(app).post("/api/auth/admin/email-otp/verify").send({ email, otp });

  it.each(["|x@attacker.test", ".*@shop.test", "owner@shop.tes."])(
    "treats %s as a plain address that isn't the admin's",
    async (email) => {
      await createAdmin();

      const res = await send(email);

      expect(res.statusCode).toBe(200);
      expect(res.body.devOtp).toBeUndefined();
      expect(sendMock).not.toHaveBeenCalled();
      expect(await OTP.countDocuments()).toBe(0);
    },
  );

  it("mails the code to the address on the admin account, not the one typed", async () => {
    await createAdmin();

    await send("  OWNER@Shop.test ");

    expect(sendMock.mock.calls[0][0].to).toBe("owner@shop.test");
  });

  it("kills a code after too many wrong guesses, even for the right one", async () => {
    await createAdmin();
    const { devOtp } = (await send("owner@shop.test")).body;
    const wrong = devOtp === "111111" ? "222222" : "111111";

    for (let i = 0; i < OTP_MAX_ATTEMPTS; i += 1) {
      expect((await verify("owner@shop.test", wrong)).statusCode).toBe(401);
    }

    expect((await verify("owner@shop.test", devOtp)).statusCode).toBe(401);
  });

  it("gives parallel guesses no extra tries", async () => {
    await createAdmin();
    const { devOtp } = (await send("owner@shop.test")).body;
    const wrong = devOtp === "111111" ? "222222" : "111111";

    await Promise.all(Array.from({ length: 20 }, () => verify("owner@shop.test", wrong)));

    expect((await OTP.findOne({ email: "owner@shop.test" })).attempts).toBe(OTP_MAX_ATTEMPTS);
  });

  it("lets the right code in after a mistake, but only once", async () => {
    await createAdmin();
    const { devOtp } = (await send("owner@shop.test")).body;
    await verify("owner@shop.test", devOtp === "111111" ? "222222" : "111111");

    const results = await Promise.all([verify("owner@shop.test", devOtp), verify("owner@shop.test", devOtp)]);

    expect(results.map((res) => res.statusCode).sort()).toEqual([200, 401]);
  });
});

describe("linking a sign-in to an existing customer", () => {
  it("never links through an unverified email, crafted or exact", async () => {
    const victim = await signIn({ uid: "victim", email: "victim@mail.test", email_verified: true });

    const crafted = await signIn({ uid: "a1", email: "victim|x@attacker.test", email_verified: false });
    const exact = await signIn({ uid: "a2", email: "victim@mail.test", email_verified: false });

    expect(crafted.id).not.toBe(victim.id);
    expect(exact.id).not.toBe(victim.id);
    expect((await signIn({ uid: "victim", email: "victim@mail.test", email_verified: true })).id).toBe(victim.id);
  });

  it("reads a verified email literally too", async () => {
    const victim = await signIn({ uid: "victim", email: "victim@mail.test", email_verified: true });
    const other = await signIn({ uid: "a1", email: "victim|x@attacker.test", email_verified: true });
    expect(other.id).not.toBe(victim.id);
  });

  it("still links an older account once the email is verified", async () => {
    await User.create({ id: "old", email: "Asha@Mail.test", role: "customer" });
    const user = await signIn({ uid: "new", email: "asha@mail.test", email_verified: true });
    expect(user.id).toBe("old");
  });

  it("keeps two phone customers apart when only the last digits differ", async () => {
    const first = await signIn({ uid: "p1", phone_number: "+919876543210" });
    const second = await signIn({ uid: "p2", phone_number: "+919876543299" });

    expect(second.id).not.toBe(first.id);
    expect(first.mobile).toBe("9876543210");
    expect(second.mobile).toBe("9876543299");
  });

  it("repairs a cut-off number at the next sign-in and gives it to nobody else", async () => {
    await User.create({ id: "old", mobile: "9198765432", firebaseUid: "p1", role: "customer" });

    // Someone whose real number happens to be the cut-off one.
    const stranger = await signIn({ uid: "p9", phone_number: "+919198765432" });
    expect(stranger.id).not.toBe("old");

    const owner = await signIn({ uid: "p1", phone_number: "+919876543210" });
    expect(owner).toMatchObject({ id: "old", mobile: "9876543210" });
  });
});

describe("mobile numbers", () => {
  it.each([
    ["+91 98765 43210", "9876543210"],
    ["919876543210", "9876543210"],
    ["09876543210", "9876543210"],
    ["9198765432", "9198765432"],
  ])("reads %s as %s on the server and in the browser", (typed, expected) => {
    expect(normalizeMobile(typed)).toBe(expected);
    expect(normalizeMobileInput(typed)).toBe(expected);
  });

  it("keeps a foreign number whole instead of making it look Indian", () => {
    expect(normalizeMobile("+6598765432")).toBe("+6598765432");
    expect(normalizeMobile("+14155550100")).toBe("+14155550100");
  });
});

describe("retired password accounts", () => {
  it("no longer lets anyone create a customer without proving the email", async () => {
    const body = { identifier: "victim@mail.test", password: "password123" };
    expect((await request(app).post("/api/auth/customer/register").send(body)).statusCode).toBe(404);
    expect((await request(app).post("/api/auth/customer/login").send(body)).statusCode).toBe(404);
  });
});
