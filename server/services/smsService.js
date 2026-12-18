export const sendOtpSms = async (mobile, otp) => {
  // No SMS provider is connected. The code is shown only on a developer's
  // machine: in production it would put a working sign-in code in the logs.
  if (process.env.NODE_ENV !== "production") {
    console.log(`[MOCK OTP] Elite Impressions -> ${mobile}: ${otp}`);
  }

  return {
    delivered: true,
    provider: "mock",
    devOtp: process.env.NODE_ENV === "production" ? undefined : otp,
  };
};
