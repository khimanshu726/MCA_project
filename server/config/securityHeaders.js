/**
 * Content-Security-Policy and Permissions-Policy for the storefront and admin.
 *
 * The CSP is the main guard against injected scripts: only scripts from this
 * site and the services it really uses can run. Each allowance is here
 * because something on the site needs it:
 *   - Razorpay checkout: its scripts (checkout + cdn), iframes and API calls.
 *   - Firebase sign-in: Google's sign-in popup and helper iframe on the
 *     project's firebaseapp.com domain, the identity APIs, and reCAPTCHA for
 *     phone (OTP) sign-in.
 *   - Google Fonts (styles + font files) and the Google Maps embed on Contact.
 *   - api.postalpincode.in for filling the city from a pincode.
 *   - Product photos come from Cloudinary, Pexels and Google profile pictures,
 *     so images may load from any https origin (images can't run code).
 * Inline styles are allowed (React style attributes); inline scripts are not.
 * If a new service is added and its requests are blocked, the browser console
 * names the directive to extend.
 */
export const CSP_DIRECTIVES = {
  defaultSrc: ["'self'"],
  scriptSrc: [
    "'self'",
    "https://checkout.razorpay.com",
    // Razorpay's checkout loads its fraud-check script from here.
    "https://cdn.razorpay.com",
    "https://apis.google.com",
    "https://www.google.com/recaptcha/",
    "https://www.gstatic.com/recaptcha/",
  ],
  styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
  fontSrc: ["'self'", "data:", "https://fonts.gstatic.com"],
  imgSrc: ["'self'", "data:", "blob:", "https:"],
  mediaSrc: ["'self'", "blob:"],
  connectSrc: [
    "'self'",
    "https://*.googleapis.com",
    "https://*.razorpay.com",
    "https://api.postalpincode.in",
    "https://www.google.com",
    "https://res.cloudinary.com",
  ],
  frameSrc: [
    "'self'",
    "https://*.razorpay.com",
    "https://*.firebaseapp.com",
    "https://www.google.com",
    "https://maps.google.com",
    "https://recaptcha.google.com",
  ],
  workerSrc: ["'self'", "blob:"],
  objectSrc: ["'none'"],
  baseUri: ["'self'"],
  formAction: ["'self'", "https://*.razorpay.com"],
  frameAncestors: ["'self'"],
  upgradeInsecureRequests: [],
};

/**
 * Browser features the site never uses are switched off, so injected code
 * (or a third-party frame) can't ask for them. Payment is left to this site
 * and Razorpay; fullscreen to this site and the Google Maps embed.
 */
export const PERMISSIONS_POLICY = [
  "camera=()",
  "microphone=()",
  "geolocation=()",
  "usb=()",
  "serial=()",
  "bluetooth=()",
  "magnetometer=()",
  "gyroscope=()",
  "accelerometer=()",
  'payment=(self "https://api.razorpay.com" "https://checkout.razorpay.com")',
  'fullscreen=(self "https://www.google.com" "https://maps.google.com")',
].join(", ");

export const permissionsPolicy = (_req, res, next) => {
  res.setHeader("Permissions-Policy", PERMISSIONS_POLICY);
  next();
};
