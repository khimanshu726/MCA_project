import mongoose from "mongoose";

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    changedAt: { type: Date, default: Date.now },
    note: { type: String, default: "" },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    orderId: { type: String, required: true, unique: true },
    customerName: { type: String, required: true },
    customerId: { type: String },
    phone: { type: String, required: true },
    email: { type: String },
    address: {
      street: { type: String, required: true },
      landmark: { type: String },
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
    },
    productName: { type: String },
    quantity: { type: Number, required: true },
    price: { type: Number, required: true },
    shippingCharge: { type: Number, default: 0 },
    // "pickup": the customer collects it from the shop (no shipping).
    deliveryMethod: { type: String, enum: ["delivery", "pickup"], default: "delivery" },
    subtotal: { type: Number, default: 0 },
    discountTotal: { type: Number, default: 0 },
    platformFee: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    savings: { type: Number, default: 0 },
    couponCode: { type: String, default: null },
    couponDiscount: { type: Number, default: 0 },
    customizationDetails: { type: String },
    // A file the customer attached themselves at checkout.
    uploadedFileURL: { type: String },
    // The artwork made in the design studio: one file per printed side of every
    // design, labelled with the product it belongs to. There used to be room
    // for a single file, so all but the last design never reached the shop.
    designFiles: {
      type: [
        new mongoose.Schema(
          {
            url: { type: String, required: true },
            productId: { type: String, default: "" },
            productName: { type: String, default: "" },
            side: { type: String, default: "" },
            designNumber: { type: Number, default: 1 },
            note: { type: String, default: "" },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    paymentMethod: { type: String, required: true },
    paymentStatus: { type: String, default: "Pending" },
    orderStatus: { type: String, default: "New" },
    notificationStatus: { type: String, default: "Unread" },
    // When the customer order-confirmation email was sent. Null until it goes
    // out. Flipped atomically (see orderStore.claimOrderConfirmationEmail) so
    // the payment-captured webhook and the client verify call — which both run
    // the same capture path — can never send two confirmations for one order.
    confirmationEmailSentAt: { type: Date, default: null },
    // When the shop's new-order alert was sent. Claimed separately from the
    // customer confirmation so a bad customer address (bounce, typo, rejected
    // domain) can never stop the shop from hearing about the order, and so a
    // retry of the customer email can never send the shop a duplicate alert.
    adminNotifiedAt: { type: Date, default: null },
    // Whether this order's items are currently out of stock on its behalf.
    // Absent on older orders (see services/orderLifecycle.js).
    stockHeld: { type: Boolean },
    // An online payment being returned to the customer. "processing" from the
    // moment it is asked for until Razorpay confirms; "failed" needs a person.
    refundStatus: { type: String, enum: ["", "processing", "refunded", "failed"], default: "" },
    refundId: { type: String, default: "" },
    refundError: { type: String, default: "" },
    refundRequestedAt: { type: Date, default: null },
    archived: { type: Boolean, default: false },
    lineItems: { type: Array, default: [] },
    razorpayOrderId: { type: String },
    razorpayPaymentId: { type: String },
    // Shipment. `trackingId` alone was never enough to be useful: a bare
    // consignment number can't become a link without knowing whose number it
    // is, so it sat on the order page as text nobody could act on. `courier`
    // is one of src/utils/couriers.js, which owns the tracking URLs.
    trackingId: { type: String, default: "" },
    courier: { type: String, default: "" },
    // Set by a human when they hand the parcel over, not derived. Nothing here
    // talks to a carrier, so any computed date would be a guess presented as a
    // promise.
    expectedDeliveryDate: { type: Date, default: null },
    statusHistory: { type: [statusHistoryEntrySchema], default: [] },
  },
  { timestamps: true }
);

export const Order = mongoose.model("Order", orderSchema);
