import {
  BRAND,
  STOREFRONT_URL,
  button,
  escapeHtml,
  formatMoney,
  orderItemsTable,
  paymentMethodLabel,
  renderLayout,
  resolveLineItems,
  sectionLabel,
} from "./layout.js";

// What has to happen to the customer's money, in one line.
const moneyLine = (order) => {
  const amount = formatMoney(order.price);
  if (order.paymentStatus === "Refunded") return `${amount} was refunded to the customer.`;
  if (order.refundStatus === "processing") return `A refund of ${amount} is on its way. Nothing for you to do.`;
  if (order.refundStatus === "failed") {
    return `The refund of ${amount} did NOT go through (${order.refundError || "no reason given"}). Open the order in the admin and press Refund.`;
  }
  if (order.paymentStatus === "Paid") return `The customer paid ${amount}. Open the order in the admin to refund it.`;
  return "Nothing was paid, so there is nothing to refund.";
};

/** Tells the shop to stop work on an order, and whether money is owed back. */
export const adminOrderCancelled = (order, { paidAfterCancelling = false } = {}) => {
  const heading =
    order.refundStatus === "failed"
      ? "A refund needs your attention"
      : paidAfterCancelling
        ? "Payment received for a cancelled order"
        : "Order cancelled by the customer";
  const money = moneyLine(order);

  const bodyHtml = `
    <table role="presentation" width="100%" style="margin:4px 0 20px;background:${BRAND.surface};border-radius:10px;">
      <tr>
        <td style="padding:14px 16px;">${sectionLabel("Order")}<div style="color:${BRAND.ink};font-size:16px;font-weight:700;">${escapeHtml(order.orderId)}</div></td>
        <td style="padding:14px 16px;text-align:right;">${sectionLabel("Payment")}<div style="color:${BRAND.text};font-size:14px;">${escapeHtml(paymentMethodLabel(order.paymentMethod))}</div></td>
      </tr>
      <tr>
        <td colspan="2" style="padding:0 16px 14px;">${sectionLabel("Customer")}<div style="color:${BRAND.text};font-size:14px;">${escapeHtml(order.customerName)}</div><div style="color:${BRAND.muted};font-size:13px;">${escapeHtml(order.phone || "")}${order.email ? ` · ${escapeHtml(order.email)}` : ""}</div></td>
      </tr>
    </table>
    <p style="margin:0 0 20px;color:${BRAND.text};font-size:14px;line-height:1.6;">${escapeHtml(money)}</p>
    ${sectionLabel("Products")}
    ${orderItemsTable(order)}
    <div style="height:24px;"></div>
    ${button("Open in admin", `${STOREFRONT_URL}/admin`)}
  `;

  return {
    subject: `${heading} · ${order.orderId}`,
    html: renderLayout({
      heading,
      subheading: `${order.customerName} · ${formatMoney(order.price)}`,
      preheader: money,
      bodyHtml,
    }),
    text: [
      `${heading}: ${order.orderId}`,
      `Customer: ${order.customerName} (${order.phone || ""}${order.email ? `, ${order.email}` : ""})`,
      money,
      "",
      "Products:",
      ...resolveLineItems(order).map((item) => `  - ${item.name} x${item.quantity}`),
    ].join("\n"),
  };
};
