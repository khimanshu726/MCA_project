import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import {
  appConfig,
  hasExplicitAdminPassword,
  isProduction,
  PUBLISHED_DEFAULT_ADMIN_PASSWORD,
  resolveAdminPasswordHash,
} from "../config.js";
import { normalizeEmail, normalizeMobile } from "../utils/authHelpers.js";
import { escapeRegExp } from "../utils/escapeRegExp.js";
import { sendWelcomeEmail } from "./email/resendService.js";
import { User } from "../models/User.js";

/**
 * Matches exactly this email address, whatever its capitals.
 *
 * Escaping is what makes it "exactly": the address used to go into the pattern
 * as typed, and "|" is a legal character in an email. "|x@attacker.test" then
 * meant "anything, or x@attacker.test", which matched the admin account.
 */
const emailFilter = (normalizedEmail) => ({ $regex: `^${escapeRegExp(normalizedEmail)}$`, $options: "i" });

export const listUsers = async () => {
  const users = await User.find({}).sort({ createdAt: -1 });
  return users.map((user) => user.toObject());
};

export const findUserById = async (id) => {
  const user = await User.findOne({ id });
  return user ? user.toObject() : null;
};

export const findUserByFirebaseUid = async (firebaseUid) => {
  if (!firebaseUid) return null;
  // Oldest first: some customers have more than one record from before first
  // sign-ins were queued, and every request must settle on the same one.
  const user = await User.findOne({ firebaseUid }).sort({ createdAt: 1 });
  return user ? user.toObject() : null;
};

export const findUserByEmail = async (email) => {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) return null;
  const user = await User.findOne({ email: emailFilter(normalizedEmail) });
  return user ? user.toObject() : null;
};

/**
 * Resolves the ADMIN account for an email, ignoring any other record that
 * happens to share it. This matters because a person can hold two accounts on
 * the same address: an admin (role "admin", with a bcrypt password) and a
 * customer created by Firebase sign-in (role "customer", no password). A plain
 * findUserByEmail can return the passwordless customer, and admin password
 * login would then reject a correct password with "Invalid credentials".
 * Scoping to role "admin" is what makes admin sign-in deterministic.
 */
export const findAdminByEmail = async (email) => {
  const normalizedEmail = normalizeEmail(email);
  if (!normalizedEmail) return null;
  const user = await User.findOne({ email: emailFilter(normalizedEmail), role: "admin" });
  return user ? user.toObject() : null;
};

export const findUserByMobile = async (mobile) => {
  const normalizedMobile = normalizeMobile(mobile);
  if (!normalizedMobile) return null;
  const user = await User.findOne({ mobile: normalizedMobile });
  return user ? user.toObject() : null;
};

export const findUserByIdentifier = async (identifier) => {
  const normalizedIdentifier = String(identifier || "").trim();

  if (!normalizedIdentifier) {
    return null;
  }

  if (normalizedIdentifier.includes("@")) {
    return findUserByEmail(normalizedIdentifier);
  }

  return findUserByMobile(normalizedIdentifier);
};

export const hasDuplicateUser = async ({ email, mobile }, ignoreUserId = "") => {
  const normalizedEmail = normalizeEmail(email);
  const normalizedMobile = normalizeMobile(mobile);

  const query = { $or: [] };

  if (normalizedEmail) {
    query.$or.push({ email: emailFilter(normalizedEmail) });
  }

  if (normalizedMobile) {
    query.$or.push({ mobile: normalizedMobile });
  }

  if (query.$or.length === 0) return false;

  if (ignoreUserId) {
    query.id = { $ne: ignoreUserId };
  }

  const existing = await User.findOne(query);
  return !!existing;
};

export const createUserRecord = async (payload) => {
  const user = new User({
    id: crypto.randomUUID(),
    email: payload.email?.trim().toLowerCase() || "",
    mobile: payload.mobile?.trim() || "",
    password: payload.password || "",
    firebaseUid: payload.firebaseUid || "",
    authProvider: payload.authProvider || "local",
    provider: payload.provider || "email",
    username: payload.username || "",
    profileImage: payload.profileImage || "",
    role: payload.role || "admin",
  });

  await user.save();
  return user.toObject();
};

export const updateUserRecord = async (id, updater) => {
  const currentUser = await User.findOne({ id });

  if (!currentUser) {
    return null;
  }

  const plainUser = currentUser.toObject();
  const nextUser = typeof updater === "function" ? updater(plainUser) : { ...plainUser, ...updater };

  delete nextUser._id;

  const updated = await User.findOneAndUpdate({ id }, nextUser, { new: true, runValidators: true });
  return updated ? updated.toObject() : null;
};

const ADMIN_SETUP_HINT =
  "Set ADMIN_EMAIL and ADMIN_PASSWORD (or ADMIN_PASSWORD_HASH) in the environment.";

/**
 * An admin account whose password is the one committed to the repo is a login
 * for anyone who can read the repo. Boot is the only moment we can notice, so
 * it says so here — loudly, and only in the log, never over HTTP: an endpoint
 * advertising "this site still uses the default admin password" is a gift to
 * exactly the wrong reader.
 */
const warnIfAdminUsesPublishedPassword = async (adminUser) => {
  if (!isProduction() || !adminUser?.password) return;

  const usesPublishedDefault = await bcrypt
    .compare(PUBLISHED_DEFAULT_ADMIN_PASSWORD, adminUser.password)
    .catch(() => false);

  if (usesPublishedDefault) {
    console.error(
      "[admin] SECURITY: the production admin account still uses the default password " +
        "published in server/config.js, so anyone who can read the repository can sign in. " +
        ADMIN_SETUP_HINT +
        " The existing account is NOT rotated automatically — change it deliberately.",
    );
  }
};

/**
 * Brings an existing admin's password back in line with the environment.
 *
 * The seed below is create-only, which meant a changed ADMIN_PASSWORD never
 * took effect: the account kept its original hash and the operator was locked
 * out with their new (correct) password. Since there is no admin
 * password-change UI, the ADMIN_PASSWORD / ADMIN_PASSWORD_HASH env vars are the
 * single source of truth, so we reconcile to them on boot.
 *
 * Gated on hasExplicitAdminPassword(): with no explicit password we do NOT
 * rotate (that would re-apply the published default), preserving the deliberate
 * "warn, don't rotate" stance for that case. Returns the (possibly updated) user.
 */
const reconcileAdminPassword = async (adminUser) => {
  if (!hasExplicitAdminPassword() || !adminUser?.password) {
    return adminUser;
  }

  let alreadyMatches = false;
  if (process.env.ADMIN_PASSWORD) {
    alreadyMatches = await bcrypt.compare(process.env.ADMIN_PASSWORD, adminUser.password).catch(() => false);
  } else if (process.env.ADMIN_PASSWORD_HASH) {
    alreadyMatches = adminUser.password === process.env.ADMIN_PASSWORD_HASH;
  }

  if (alreadyMatches) {
    return adminUser;
  }

  const updated = await updateUserRecord(adminUser.id, (current) => ({
    ...current,
    password: resolveAdminPasswordHash(),
  }));
  console.log("[admin] Reconciled admin password from the environment.");
  return updated || adminUser;
};

export const ensureDefaultAdminUser = async () => {
  // Resolve the admin by its configured EMAIL only. The previous fallback
  // `|| findUserByMobile(appConfig.adminPhone)` matched a pre-existing admin by
  // the shared default phone (9876543210), so changing ADMIN_EMAIL never
  // created a new account — it kept reconciling the stale one, and the new
  // email had no admin to sign in with. Email is the admin's identity.
  const existingAdmin = await findAdminByEmail(appConfig.adminEmail);

  if (existingAdmin) {
    const reconciled = await reconcileAdminPassword(existingAdmin);
    await warnIfAdminUsesPublishedPassword(reconciled);
    console.log(`[admin] Admin login ready for ${reconciled.email}`);
    return reconciled;
  }

  // Seeding a known-credential admin is a convenience for local development and
  // a backdoor in production. Refuse rather than mint one: an operator who has
  // not chosen a password has not chosen this account either.
  if (isProduction() && !hasExplicitAdminPassword()) {
    console.error(
      `[admin] Refusing to create the default admin account in production: no admin password is ` +
        `configured, and seeding one would use the password published in server/config.js. ` +
        ADMIN_SETUP_HINT,
    );
    return null;
  }

  const created = await createUserRecord({
    email: appConfig.adminEmail,
    mobile: appConfig.adminPhone,
    password: resolveAdminPasswordHash(),
    provider: "email",
    role: "admin",
  });
  console.log(`[admin] Created admin account. Admin login ready for ${created.email}`);
  return created;
};

const mapFirebaseProvider = (providerId = "") => {
  if (providerId === "google.com") return "google";
  if (providerId === "facebook.com") return "facebook";
  if (providerId === "phone") return "mobile";
  return "firebase";
};

// A new customer's first page sends several requests at once. Left to run side
// by side, each finds no customer and creates one, and their cart or order can
// land on a record they never see again. So first sign-ins queue per account.
const firstSignIns = new Map();

const inTurn = async (key, work) => {
  const turn = (firstSignIns.get(key) || Promise.resolve()).then(work, work);
  firstSignIns.set(key, turn);

  try {
    return await turn;
  } finally {
    if (firstSignIns.get(key) === turn) {
      firstSignIns.delete(key);
    }
  }
};

export const upsertCustomerFromFirebaseClaims = async (decodedToken) => {
  const firebaseUid = decodedToken.uid || "";

  if (!firebaseUid || (await findUserByFirebaseUid(firebaseUid))) {
    return upsertCustomer(decodedToken);
  }

  return inTurn(firebaseUid, () => upsertCustomer(decodedToken));
};

const upsertCustomer = async (decodedToken) => {
  const firebaseUid = decodedToken.uid || "";
  const email = normalizeEmail(decodedToken.email || "");
  // Anyone can open an account in someone else's name; only the owner of the
  // address can verify it. So an unverified email never finds an existing
  // customer: that would hand over their orders and addresses.
  const emailIsProven = decodedToken.email_verified === true;
  const mobile = normalizeMobile(decodedToken.phone_number || "");
  const profileImage = decodedToken.picture || "";
  const provider = mapFirebaseProvider(decodedToken.firebase?.sign_in_provider || decodedToken.sign_in_provider || "");
  const username = decodedToken.name || "";

  let existingUser = await findUserByFirebaseUid(firebaseUid);

  if (!existingUser) {
    const proofs = [];

    if (email && emailIsProven) {
      proofs.push({ email: emailFilter(email) });
    }

    if (mobile) {
      // Only a record no sign-in owns yet. Numbers stored before normalizeMobile
      // was fixed are missing digits, so a match on one that already belongs to
      // another sign-in could be a different person.
      proofs.push({ mobile, firebaseUid: { $in: ["", null] } });
    }

    if (proofs.length > 0) {
      const matchedUser = await User.findOne({ role: "customer", $or: proofs });
      existingUser = matchedUser ? matchedUser.toObject() : null;
    }
  }

  if (!existingUser) {
    const createdUser = await createUserRecord({
      email,
      mobile,
      firebaseUid,
      provider,
      authProvider: "firebase",
      username,
      profileImage,
      role: "customer",
    });
    // First time we've seen this customer → welcome email (once). Best-effort;
    // never blocks the authenticated request that triggered the upsert.
    if (createdUser?.email) {
      sendWelcomeEmail(createdUser).catch((error) =>
        console.error(`[email] welcome email failed for ${createdUser.email}:`, error),
      );
    }
    return createdUser;
  }

  return updateUserRecord(existingUser.id, (currentUser) => ({
    ...currentUser,
    email: email || currentUser.email || "",
    mobile: mobile || currentUser.mobile || "",
    firebaseUid: firebaseUid || currentUser.firebaseUid || "",
    provider: provider || currentUser.provider || "firebase",
    authProvider: "firebase",
    username: username || currentUser.username || "",
    profileImage: profileImage || currentUser.profileImage || "",
    role: currentUser.role || "customer",
  }));
};
