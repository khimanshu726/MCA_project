import { useCallback, useEffect, useMemo, useState } from "react";
import { API_ASSET_BASE_URL, deleteOrder, fetchOrder, fetchOrders, refundOrder, updateOrder } from "../lib/adminApi";
import { useAdminAuth } from "../context/AdminAuthContext";
import ShipmentPanel from "../components/ShipmentPanel";
import OrderLinePhoto from "../components/OrderLinePhoto";
import { canUndoCash, isCashDue, orderMoney } from "../lib/orderMoney";
import { rowKeyHandler, useStackedReveal } from "../lib/useStackedReveal";

const statusOptions = [
  "All",
  "PaymentPending",
  "PaymentFailed",
  "Placed",
  "Confirmed",
  "Packed",
  "Shipped",
  "OutForDelivery",
  "Delivered",
  "Cancelled",
  "Returned",
  "Refunded",
];
const STATUS_LABELS = {
  OutForDelivery: "Out for Delivery",
  PaymentPending: "Payment Pending",
  PaymentFailed: "Payment Failed",
};
const statusLabel = (status) => STATUS_LABELS[status] || status;
// Manual forward progression only — an admin moves an order one step at a
// time; there's no carrier integration, so "shipped"/"delivered" here just
// means the admin has confirmed that step happened.
const FORWARD_STATUS_STEPS = {
  Placed: "Confirmed",
  Confirmed: "Packed",
  Packed: "Shipped",
  Shipped: "OutForDelivery",
  OutForDelivery: "Delivered",
};
// PaymentPending is also excluded from admin actions: an unpaid reservation
// must be confirmed by the payment gateway, never by hand.
const TERMINAL_ORDER_STATUSES = ["Cancelled", "Returned", "Refunded", "PaymentFailed", "PaymentPending"];
const orderCurrency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const formatMoney = (value) => orderCurrency.format(value || 0);

const buildFileLink = (uploadedFileURL) => {
  if (!uploadedFileURL) {
    return "";
  }

  if (/^https?:\/\//i.test(uploadedFileURL)) {
    return uploadedFileURL;
  }

  return `${API_ASSET_BASE_URL}${uploadedFileURL}`;
};

// Every file to print, named so two designs can't be mixed up.
const designFileName = (file, files) => {
  const hasSeveral = files.some((other) => other.productId === file.productId && other.designNumber > 1);
  return [file.productName || "Design", hasSeveral ? `design ${file.designNumber}` : "", file.side].filter(Boolean).join(", ");
};

// Same rule as the server: paid online, not going to be delivered, and no
// refund under way.
const canRefund = (order) =>
  ["Cancelled", "Returned"].includes(order.orderStatus) &&
  order.paymentStatus === "Paid" &&
  Boolean(order.razorpayPaymentId) &&
  order.refundStatus !== "processing";

const REFUND_NOTES = {
  processing: "Refund started. Razorpay is processing it.",
  refunded: "Refunded to the customer.",
};

function AdminOrdersPage() {
  const { token } = useAdminAuth();
  const [filters, setFilters] = useState({
    status: "All",
    date: "",
    query: "",
  });
  const [orders, setOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const { panelRef, listRef, revealPanel, revealList } = useStackedReveal();
  // Only a row the admin picked scrolls; the first order auto-selected on
  // load must not yank the page away from the filters.
  const openOrder = (orderId) => {
    setSelectedOrderId(orderId);
    revealPanel();
  };
  const [isLoading, setIsLoading] = useState(true);
  const [isDetailLoading, setIsDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [isSavingShipment, setIsSavingShipment] = useState(false);
  const [isRefunding, setIsRefunding] = useState(false);

  const loadOrders = useCallback(
    async (preferredOrderId) => {
      setIsLoading(true);
      setError("");

      try {
        const response = await fetchOrders(token, {
          status: filters.status === "All" ? "" : filters.status,
          date: filters.date,
          query: filters.query,
        });

        setOrders(response.orders);
        setSelectedOrderId(preferredOrderId || response.orders[0]?.id || "");
      } catch (loadError) {
        setError(loadError.message || "Unable to load orders.");
      } finally {
        setIsLoading(false);
      }
    },
    [filters.date, filters.query, filters.status, token],
  );

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    const loadSelectedOrder = async () => {
      if (!selectedOrderId) {
        setSelectedOrder(null);
        return;
      }

      setIsDetailLoading(true);

      try {
        const response = await fetchOrder(selectedOrderId, token);
        setSelectedOrder(response.order);

        if (response.order.notificationStatus === "Unread") {
          const updateResponse = await updateOrder(
            selectedOrderId,
            { notificationStatus: "Seen" },
            token,
          );
          setSelectedOrder(updateResponse.order);
          setOrders((currentOrders) =>
            currentOrders.map((order) => (order.id === selectedOrderId ? updateResponse.order : order)),
          );
        }
      } catch (loadError) {
        setError(loadError.message || "Unable to load the order details.");
      } finally {
        setIsDetailLoading(false);
      }
    };

    loadSelectedOrder();
  }, [selectedOrderId, token]);

  const unreadCount = useMemo(
    () => orders.filter((order) => order.notificationStatus === "Unread").length,
    [orders],
  );

  const money = useMemo(() => orderMoney(orders), [orders]);

  const handleStatusUpdate = async (nextStatus) => {
    if (!selectedOrder) {
      return;
    }

    setActionMessage("");

    try {
      const response = await updateOrder(
        selectedOrder.id,
        {
          orderStatus: nextStatus,
          // So a page left open can't overrule a customer who cancelled since.
          currentStatus: selectedOrder.orderStatus,
          notificationStatus: "Seen",
        },
        token,
      );

      setSelectedOrder(response.order);
      setOrders((currentOrders) =>
        currentOrders.map((order) => (order.id === response.order.id ? response.order : order)),
      );
      setActionMessage(`Order moved to ${nextStatus}.`);
    } catch (updateError) {
      setActionMessage(updateError.message || "Unable to update the order.");
    }
  };

  const handleCash = async (paymentStatus) => {
    setActionMessage("");
    try {
      const { order } = await updateOrder(selectedOrder.id, { paymentStatus }, token);
      setSelectedOrder(order);
      setOrders((currentOrders) => currentOrders.map((row) => (row.id === order.id ? order : row)));
      setActionMessage(paymentStatus === "Paid" ? `${formatMoney(order.price)} cash received.` : "Marked as not paid yet.");
    } catch (updateError) {
      setActionMessage(updateError.message || "Unable to update the payment.");
    }
  };

  const handleCancelOrder = () => {
    const refundReminder =
      selectedOrder.paymentStatus === "Paid" && selectedOrder.razorpayPaymentId
        ? `\n\nThe customer paid ${formatMoney(selectedOrder.price)} online. Use the Refund button afterwards to send it back.`
        : "";
    if (window.confirm(`Cancel order ${selectedOrder.orderId} for ${selectedOrder.customerName}?${refundReminder}`)) {
      handleStatusUpdate("Cancelled");
    }
  };

  const handleRefund = async () => {
    const question = `Refund ${formatMoney(selectedOrder.price)} to ${selectedOrder.customerName} for order ${selectedOrder.orderId}? The money goes back through Razorpay and this can't be undone.`;
    if (!window.confirm(question)) return;

    setIsRefunding(true);
    setActionMessage("");
    const show = (order) => {
      if (!order) return;
      setSelectedOrder(order);
      setOrders((currentOrders) => currentOrders.map((row) => (row.id === order.id ? order : row)));
    };
    try {
      const response = await refundOrder(selectedOrder.id, token);
      show(response.order);
      setActionMessage(response.message);
    } catch (refundError) {
      show(refundError.payload?.order);
      setActionMessage(refundError.message || "Unable to refund the order.");
    } finally {
      setIsRefunding(false);
    }
  };

  const handleSaveShipment = async (shipment) => {
    if (!selectedOrder) return;
    setIsSavingShipment(true);
    setActionMessage("");

    try {
      const response = await updateOrder(selectedOrder.id, shipment, token);
      setSelectedOrder(response.order);
      setOrders((currentOrders) =>
        currentOrders.map((order) => (order.id === response.order.id ? response.order : order)),
      );
      setActionMessage("Shipment details saved.");
    } catch (saveError) {
      setActionMessage(saveError.message || "Unable to save the shipment details.");
    } finally {
      setIsSavingShipment(false);
    }
  };

  const handleDeleteOrder = async () => {
    if (!selectedOrder || !window.confirm(`Delete order ${selectedOrder.orderId}?`)) {
      return;
    }

    try {
      await deleteOrder(selectedOrder.id, token);
      setActionMessage("Order deleted.");
      setSelectedOrder(null);
      setSelectedOrderId("");
      await loadOrders();
    } catch (deleteError) {
      setActionMessage(deleteError.message || "Unable to delete the order.");
    }
  };

  return (
    <main className="page-stack">
      <section className="section-panel">
        <div className="section-heading">
          <p className="eyebrow">Dashboard</p>
          <h2>Track new jobs, payment state, and production progress in one place.</h2>
        </div>

        <div className="admin-metrics-grid">
          <article className="summary-card">
            <p className="eyebrow">Unread</p>
            <strong className="dashboard-metric">{unreadCount}</strong>
            <p className="section-copy">Orders still highlighted as new in the queue.</p>
          </article>
          <article className="summary-card">
            <p className="eyebrow">Orders</p>
            <strong className="dashboard-metric">{orders.length}</strong>
            <p className="section-copy">Orders matching your current filters.</p>
          </article>
          <article className="summary-card">
            <p className="eyebrow">Money received</p>
            <strong className="dashboard-metric">{formatMoney(money.received)}</strong>
            <p className="section-copy">
              Paid orders in this list, without cancelled or refunded ones. Cash still to collect:{" "}
              {formatMoney(money.toCollect)}.
            </p>
          </article>
        </div>
      </section>

      <section className="section-panel admin-dashboard-layout">
        <div className="admin-orders-column" ref={listRef} tabIndex={-1}>
          <div className="delivery-form-card admin-filters-grid">
            <div className="input-field">
              <label className="field-label strong-label" htmlFor="status-filter">
                Order Status
              </label>
              <select
                id="status-filter"
                value={filters.status}
                onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
              >
                {statusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>

            <div className="input-field">
              <label className="field-label strong-label" htmlFor="date-filter">
                Order Date
              </label>
              <input
                id="date-filter"
                type="date"
                value={filters.date}
                onChange={(event) => setFilters((current) => ({ ...current, date: event.target.value }))}
              />
            </div>

            <div className="input-field full-span">
              <label className="field-label strong-label" htmlFor="search-filter">
                Search
              </label>
              <input
                id="search-filter"
                type="text"
                placeholder="Search by order ID, customer, email, or product"
                value={filters.query}
                onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))}
              />
            </div>
          </div>

          <div className="orders-table-shell">
            {isLoading ? (
              <div className="summary-card">
                <p className="section-copy">Loading orders...</p>
              </div>
            ) : error && orders.length === 0 ? (
              <div className="summary-card" role="alert">
                <p className="field-error">Couldn&rsquo;t load the orders: {error}</p>
                <div className="action-row">
                  <button type="button" className="secondary-button" onClick={() => loadOrders()}>
                    Try again
                  </button>
                </div>
              </div>
            ) : orders.length > 0 ? (
              <table className="orders-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Products</th>
                    <th>Total</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr
                      key={order.id}
                      className={`${selectedOrderId === order.id ? "selected-row" : ""} ${
                        order.notificationStatus === "Unread" ? "unread-row" : ""
                      }`}
                      tabIndex={0}
                      onClick={() => openOrder(order.id)}
                      onKeyDown={rowKeyHandler(() => openOrder(order.id))}
                    >
                      <td>
                        <strong>{order.orderId}</strong>
                        <span>{new Date(order.createdAt).toLocaleDateString("en-IN")}</span>
                      </td>
                      <td data-label="Customer">
                        <strong>{order.customerName}</strong>
                        <span>{order.phone}</span>
                      </td>
                      <td data-label="Products">{order.productName}</td>
                      <td data-label="Total">{formatMoney(order.price)}</td>
                      <td data-label="Status">
                        <span className={`status-badge status-${order.orderStatus.toLowerCase()}`}>
                          {statusLabel(order.orderStatus)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="summary-card">
                <p className="section-copy">No orders match the current filters yet.</p>
              </div>
            )}
          </div>
        </div>

        <aside className="checkout-column" ref={panelRef} tabIndex={-1}>
          <div className="summary-card">
            <div className="admin-panel-head">
              <p className="eyebrow">Order detail</p>
              <button type="button" className="ghost-button admin-back-to-list" onClick={revealList}>
                Back to list
              </button>
            </div>
            {isDetailLoading ? (
              <p className="section-copy">Loading the selected order...</p>
            ) : selectedOrder ? (
              <div className="order-detail-stack">
                <div className="order-detail-block">
                  <strong>{selectedOrder.orderId}</strong>
                  <span>{new Date(selectedOrder.createdAt).toLocaleString("en-IN")}</span>
                </div>
                <div className="order-detail-block">
                  <span className={`status-badge status-${selectedOrder.orderStatus.toLowerCase()}`}>
                    {statusLabel(selectedOrder.orderStatus)}
                  </span>
                  <span className={`status-badge status-${selectedOrder.paymentStatus.toLowerCase()}`}>
                    {selectedOrder.paymentStatus}
                  </span>
                </div>
                <div className="order-detail-block">
                  <strong>{selectedOrder.customerName}</strong>
                  <span>{selectedOrder.phone}</span>
                  <span>{selectedOrder.email}</span>
                </div>
                <div className="order-detail-block">
                  <strong>
                    {selectedOrder.deliveryMethod === "pickup"
                      ? "Pickup from the shop (customer collects; their address)"
                      : "Delivery address"}
                  </strong>
                  <span>
                    {selectedOrder.address.street}
                    {selectedOrder.address.landmark ? `, ${selectedOrder.address.landmark}` : ""}
                  </span>
                  <span>
                    {selectedOrder.address.city}, {selectedOrder.address.state} - {selectedOrder.address.pincode}
                  </span>
                </div>
                <div className="order-detail-block">
                  <strong>Line items</strong>
                  {selectedOrder.lineItems.map((item) => (
                    <span key={item.productId} className={item.photo?.id ? "order-line-with-photo" : undefined}>
                      <span>
                        {item.productCode ? item.productCode + " · " : ""}
                        {item.name} x {item.quantity} ({formatMoney(item.totalPrice)})
                      </span>
                      {/* Studio options and a wedding card's names, date and venue. */}
                      {item.customizationText ? (
                        <span className="order-line-details">{item.customizationText}</span>
                      ) : null}
                      {/* The customer's photo for a personalised product, opened
                          through a time-limited link: open the full file to print it. */}
                      {item.photo?.id ? <OrderLinePhoto photo={item.photo} productName={item.name} token={token} /> : null}
                    </span>
                  ))}
                </div>
                <div className="order-detail-block">
                  <strong>Customization</strong>
                  <span>{selectedOrder.customizationDetails || "No special instructions provided."}</span>
                </div>
                {selectedOrder.designFiles?.length > 0 ? (
                  <div className="order-detail-block">
                    <strong>Files to print ({selectedOrder.designFiles.length})</strong>
                    {selectedOrder.designFiles.map((file) => (
                      <span key={file.url}>
                        <a className="mini-link" href={buildFileLink(file.url)} target="_blank" rel="noreferrer">
                          {designFileName(file, selectedOrder.designFiles)}
                        </a>
                        {file.note ? <span className="order-line-details">{file.note}</span> : null}
                      </span>
                    ))}
                  </div>
                ) : null}
                {selectedOrder.uploadedFileURL ? (
                  <div className="order-detail-block">
                    <strong>File the customer attached</strong>
                    <a
                      className="mini-link"
                      href={buildFileLink(selectedOrder.uploadedFileURL)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Download upload
                    </a>
                  </div>
                ) : null}
                <div className="order-detail-block">
                  <strong>Total</strong>
                  <span>Shipping: {formatMoney(selectedOrder.shippingCharge || 0)}</span>
                  <span>{formatMoney(selectedOrder.price)}</span>
                  {REFUND_NOTES[selectedOrder.refundStatus] ? <span>{REFUND_NOTES[selectedOrder.refundStatus]}</span> : null}
                  {selectedOrder.refundStatus === "failed" ? (
                    <span className="field-error" role="alert">
                      The refund didn&rsquo;t go through: {selectedOrder.refundError} Press Refund to try again.
                    </span>
                  ) : null}
                </div>
                {(() => {
                  // Why an order is in this state: cancelled by the customer, paid late…
                  const latest = selectedOrder.statusHistory?.at(-1);
                  return latest?.note ? (
                    <div className="order-detail-block">
                      <strong>Last change</strong>
                      <span>{latest.note}</span>
                    </div>
                  ) : null;
                })()}
                <ShipmentPanel order={selectedOrder} onSave={handleSaveShipment} isSaving={isSavingShipment} />

                <div className="action-row">
                  {FORWARD_STATUS_STEPS[selectedOrder.orderStatus] ? (
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => handleStatusUpdate(FORWARD_STATUS_STEPS[selectedOrder.orderStatus])}
                    >
                      Mark {statusLabel(FORWARD_STATUS_STEPS[selectedOrder.orderStatus])}
                    </button>
                  ) : null}
                  {isCashDue(selectedOrder) ? (
                    <button type="button" className="secondary-button" onClick={() => handleCash("Paid")}>
                      Cash received: {formatMoney(selectedOrder.price)}
                    </button>
                  ) : null}
                  {canUndoCash(selectedOrder) ? (
                    <button type="button" className="secondary-button" onClick={() => handleCash("Pending")}>
                      Undo cash received
                    </button>
                  ) : null}
                  {!TERMINAL_ORDER_STATUSES.includes(selectedOrder.orderStatus) ? (
                    <button type="button" className="secondary-button" onClick={handleCancelOrder}>
                      Cancel Order
                    </button>
                  ) : null}
                  {canRefund(selectedOrder) ? (
                    <button type="button" className="secondary-button" onClick={handleRefund} disabled={isRefunding}>
                      {isRefunding ? "Refunding..." : `Refund ${formatMoney(selectedOrder.price)}`}
                    </button>
                  ) : null}
                  <button type="button" className="secondary-button danger-button" onClick={handleDeleteOrder}>
                    Delete Order
                  </button>
                </div>
                {actionMessage ? <p className="submit-message">{actionMessage}</p> : null}
              </div>
            ) : (
              <p className="section-copy">Select an order from the table to inspect and manage it.</p>
            )}
          </div>

          {error ? (
            <div className="summary-card">
              <p className="field-error">{error}</p>
            </div>
          ) : null}
        </aside>
      </section>
    </main>
  );
}

export default AdminOrdersPage;
