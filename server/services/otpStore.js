import bcrypt from "bcryptjs";
import { normalizeEmail, normalizeMobile } from "../utils/authHelpers.js";
import { OTP } from "../models/OTP.js";

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MIN_INTERVAL_MS = 60 * 1000;
const OTP_WINDOW_MS = 60 * 60 * 1000;
const OTP_MAX_REQUESTS_PER_WINDOW = 5;
// A 6-digit code has a million values, so it is only safe if it can't be
// guessed at freely. After this many tries the code is dead.
export const OTP_MAX_ATTEMPTS = 5;

// The delete filter for a record, using whichever key it was stored under.
const recordFilter = (record) => (record.email ? { email: record.email } : { mobile: record.mobile });

const cleanupOtpRecord = async (record) => {
  if (!record) return null;
  const now = Date.now();

  const recentHistory = (record.requestHistory || []).filter((value) => now - Number(value) < OTP_WINDOW_MS);
  const isValid = new Date(record.expiresAt).getTime() > now || recentHistory.length > 0;

  if (!isValid) {
    await OTP.findOneAndDelete(recordFilter(record));
    return null;
  }

  if (recentHistory.length !== record.requestHistory.length) {
    record.requestHistory = recentHistory;
    await record.save();
  }

  return record;
};

/**
 * Store an OTP under a key filter — { mobile } or { email }. Same bcrypt hash,
 * 5-minute TTL, and 1/min + 5/hour rate limits regardless of channel.
 */
const saveOtp = async (filter, otp) => {
  const now = Date.now();

  let existingRecord = await OTP.findOne(filter);
  existingRecord = await cleanupOtpRecord(existingRecord);

  const recentHistory = existingRecord?.requestHistory || [];

  if (recentHistory.length >= OTP_MAX_REQUESTS_PER_WINDOW) {
    return {
      ok: false,
      message: "Too many OTP requests. Please try again in a little while.",
    };
  }

  if (recentHistory.length > 0 && now - Number(recentHistory[recentHistory.length - 1]) < OTP_MIN_INTERVAL_MS) {
    return {
      ok: false,
      message: "Please wait a minute before requesting another OTP.",
    };
  }

  const codeHash = await bcrypt.hash(String(otp), 10);
  const expiresAt = new Date(now + OTP_TTL_MS);

  if (existingRecord) {
    existingRecord.codeHash = codeHash;
    existingRecord.expiresAt = expiresAt;
    existingRecord.attempts = 0;
    existingRecord.requestHistory.push(now);
    await existingRecord.save();
  } else {
    existingRecord = new OTP({ ...filter, codeHash, expiresAt, requestHistory: [now] });
    await existingRecord.save();
  }

  return {
    ok: true,
    expiresAt: existingRecord.expiresAt.toISOString(),
  };
};

const verifyOtp = async (filter, otp) => {
  // The try is counted before the code is compared, in one step, so guesses
  // sent at the same moment each use one up. The record itself stays: it also
  // holds the limit on how often a new code can be asked for.
  const targetRecord = await OTP.findOneAndUpdate(
    { ...filter, expiresAt: { $gt: new Date() }, attempts: { $not: { $gte: OTP_MAX_ATTEMPTS } } },
    { $inc: { attempts: 1 } },
    { returnDocument: "after" },
  );

  if (!targetRecord) {
    return false;
  }

  const matches = await bcrypt.compare(String(otp), targetRecord.codeHash);

  if (!matches) {
    return false;
  }

  // Single use: of two requests with the right code, only one deletes it.
  const used = await OTP.findOneAndDelete({ _id: targetRecord._id, codeHash: targetRecord.codeHash });
  return Boolean(used);
};

export const saveOtpForMobile = (mobile, otp) => saveOtp({ mobile: normalizeMobile(mobile) }, otp);
export const verifyOtpForMobile = (mobile, otp) => verifyOtp({ mobile: normalizeMobile(mobile) }, otp);

export const saveOtpForEmail = (email, otp) => saveOtp({ email: normalizeEmail(email) }, otp);
export const verifyOtpForEmail = (email, otp) => verifyOtp({ email: normalizeEmail(email) }, otp);
