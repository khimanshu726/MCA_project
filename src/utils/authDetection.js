const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The 10 digits of an Indian mobile number as typed, pasted or autofilled.
 * Phones autofill "+91 98765 43210"; keeping its first ten digits gave
 * 9198765432 and texted the code to a stranger.
 */
export const normalizeMobileInput = (value) => {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits.slice(0, 10);
};

export const detectLoginType = (value = "") => {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return "unknown";
  }

  if (trimmedValue.includes("@") && emailPattern.test(trimmedValue.toLowerCase())) {
    return "email";
  }

  if (/^\d{10}$/.test(normalizeMobileInput(trimmedValue)) && normalizeMobileInput(trimmedValue) === trimmedValue) {
    return "mobile";
  }

  return "unknown";
};
