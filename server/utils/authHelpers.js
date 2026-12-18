import jwt from "jsonwebtoken";
import { appConfig } from "../config.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const mobilePattern = /^\d{10}$/;

export const normalizeEmail = (value) => String(value ?? "").trim().toLowerCase();

/**
 * The 10-digit form of an Indian mobile number, however it was written
 * ("+91 98765 43210", "09876543210", "9876543210").
 *
 * This used to keep the FIRST ten digits, so the "+919876543210" Firebase
 * sends became "9198765432": the last two digits were lost, and everyone whose
 * number shares the first eight looked like the same customer. A number that
 * isn't Indian is kept whole (with its "+"), so it can never be mistaken for
 * one, and it fails the 10-digit checks.
 */
export const normalizeMobile = (value) => {
  const text = String(value ?? "").trim();
  const digits = text.replace(/\D/g, "");

  if (text.startsWith("+") && !digits.startsWith("91")) return `+${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
};

export const detectLoginType = (identifier = "") => {
  const trimmedValue = identifier.trim();

  if (!trimmedValue) {
    return "unknown";
  }

  if (trimmedValue.includes("@") && emailPattern.test(trimmedValue.toLowerCase())) {
    return "email";
  }

  if (mobilePattern.test(normalizeMobile(trimmedValue)) && normalizeMobile(trimmedValue) === trimmedValue) {
    return "mobile";
  }

  return "unknown";
};

export const issueAuthToken = (user) =>
  jwt.sign(
    {
      sub: user.id,
      role: user.role || "admin",
      email: user.email || "",
      mobile: user.mobile || "",
      provider: user.provider || "email",
    },
    appConfig.jwtSecret,
    { expiresIn: "8h" },
  );

export const mapUserForClient = (user) => ({
  id: user.id,
  // The registered name (synced from the Firebase displayName). Without this the
  // profile fetch overwrote the client user with a nameless shape, so the header
  // greeting fell back to the email local-part instead of the person's name.
  username: user.username || "",
  email: user.email || "",
  mobile: user.mobile || "",
  provider: user.provider || "email",
  profileImage: user.profileImage || "",
  role: user.role || "admin",
  createdAt: user.createdAt,
});

export const validateEmailRegistrationPayload = ({ identifier, password }) => {
  const errors = {};
  const loginType = detectLoginType(identifier);

  if (loginType !== "email") {
    errors.identifier = "Enter a valid email address for email registration.";
  }

  if (!password?.trim()) {
    errors.password = "Password is required for email registration.";
  } else if (password.trim().length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }

  return errors;
};

export const validateLoginPayload = ({ identifier, password }) => {
  const errors = {};
  const loginType = detectLoginType(identifier);

  if (loginType === "unknown") {
    errors.identifier = "Enter a valid email address or 10-digit mobile number.";
  }

  if (loginType === "email" && !password?.trim()) {
    errors.password = "Password is required for email login.";
  }

  return {
    errors,
    loginType,
  };
};

export const validateOtpPayload = ({ mobile, otp }) => {
  const errors = {};
  const normalizedMobile = normalizeMobile(mobile);

  if (!mobilePattern.test(normalizedMobile)) {
    errors.mobile = "Enter a valid 10-digit mobile number.";
  }

  if (otp !== undefined && !/^\d{6}$/.test(String(otp || ""))) {
    errors.otp = "OTP must be exactly 6 digits.";
  }

  return errors;
};
