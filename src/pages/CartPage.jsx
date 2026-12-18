import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import CartItemCard from "../components/cart/CartItemCard";
import CartSkeleton from "../components/cart/CartSkeleton";
import EmptyCartState from "../components/cart/EmptyCartState";
import FrequentlyBoughtTogether from "../components/cart/FrequentlyBoughtTogether";
import { useFrequentlyBoughtTogether } from "../hooks/useFrequentlyBoughtTogether";
import MobileCheckoutBar from "../components/cart/MobileCheckoutBar";
import OrderSummaryCard from "../components/cart/OrderSummaryCard";
import RecentlyViewed from "../components/cart/RecentlyViewed";
import SelectAllBar from "../components/cart/SelectAllBar";
import YouMayAlsoLike from "../components/cart/YouMayAlsoLike";
import Dialog from "../components/ui/Dialog";
import LoadError from "../components/ui/LoadError";
import Toast from "../components/ui/Toast";
import Button from "../components/ui/Button";
import { useCart } from "../hooks/useCart";
import { useToast } from "../hooks/useToast";
import Seo from "../components/Seo";
import { setDesignsInCart } from "../customizer/checkoutDesigns";

function CartPage() {
  const navigate = useNavigate();
  const {
    items,
    cartItems,
    pricing,
    couponError,
    isLoading,
    isError,
    refetch,
    isRefetching,
    isApplyingCoupon,
    pendingQuantityProductId,
    isAuthenticated,
    addToCart,
    removeFromCart,
    updateQuantity,
    toggleSaveForLater,
    applyCoupon,
    removeCoupon,
  } = useCart();
  const { toast, pushToast, dismiss } = useToast();

  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  useEffect(() => {
    setSelectedIds((prev) => {
      const next = new Set(
        [...prev].filter((id) => items.some((item) => item.productId === id)),
      );
      return next.size === prev.size ? prev : next;
    });
  }, [items]);

  useEffect(() => {
    if (couponError) {
      pushToast({ type: "error", message: couponError });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couponError]);

  const activeItems = useMemo(
    () => items.filter((item) => !item.savedForLater),
    [items],
  );
  // Same query (and cache) as the Frequently bought together rail, so the
  // "You may also like" rail can leave those products out.
  const { data: boughtTogether } = useFrequentlyBoughtTogether(
    activeItems[0]?.productId,
    8,
  );
  const savedItems = useMemo(
    () => items.filter((item) => item.savedForLater),
    [items],
  );
  const selectableItems = useMemo(
    () => activeItems.filter((item) => !item.isOutOfStock),
    [activeItems],
  );
  const allSelected =
    selectableItems.length > 0 &&
    selectableItems.every((item) => selectedIds.has(item.productId));

  // Checkout only ever includes purchasable items — active, in-stock, not
  // saved for later. Selection drives bulk delete, not partial checkout.
  const purchasableCartItems = useMemo(
    () =>
      cartItems.filter((item) =>
        activeItems.some(
          (entry) =>
            entry.productId === item.id &&
            !entry.isOutOfStock &&
            !entry.isMissing,
        ),
      ),
    [cartItems, activeItems],
  );

  const toggleSelect = (productId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) next.delete(productId);
      else next.add(productId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds(
      allSelected
        ? new Set()
        : new Set(selectableItems.map((item) => item.productId)),
    );
  };

  const handleRemove = async (productId) => {
    const removedItem = items.find((entry) => entry.productId === productId);
    await removeFromCart(productId);
    await setDesignsInCart(productId, false);

    if (removedItem && !removedItem.isMissing) {
      pushToast({
        type: "info",
        message: `${removedItem.product.name} removed from cart.`,
        action: {
          label: "Undo",
          onClick: async () => {
            await setDesignsInCart(productId, true);
            await addToCart(removedItem.product, removedItem.quantity);
          },
        },
      });
    }
  };

  const handleBulkRemove = async () => {
    const ids = [...selectedIds];
    await Promise.all(ids.map((id) => removeFromCart(id)));
    await Promise.all(ids.map((id) => setDesignsInCart(id, false)));
    setSelectedIds(new Set());
    setBulkDeleteOpen(false);
    pushToast({
      type: "success",
      message: `${ids.length} item${ids.length === 1 ? "" : "s"} removed.`,
    });
  };

  return (
    <main className="page-stack">
      <Seo title="Your cart" path="/cart" noindex />
      <Toast toast={toast} onDismiss={dismiss} />

      <section className="section-panel">
        <div className="section-heading">
          <p className="eyebrow">Cart</p>
          <h2>Review your items before checkout.</h2>
          <p className="section-copy">
            {isAuthenticated
              ? "Adjust quantities, save items for later, and apply a coupon before continuing to delivery and payment."
              : "Adjust quantities and apply a coupon before continuing to delivery and payment."}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
          <div className="flex flex-col gap-4">
            {isLoading ? (
              <CartSkeleton />
            ) : isError ? (
              <LoadError what="your cart" onRetry={refetch} isRetrying={isRefetching} />
            ) : items.length === 0 ? (
              <EmptyCartState />
            ) : (
              <>
                <SelectAllBar
                  allSelected={allSelected}
                  someSelected={selectedIds.size > 0}
                  onToggleAll={toggleSelectAll}
                  selectedCount={selectedIds.size}
                  totalCount={selectableItems.length}
                  onBulkRemove={() => setBulkDeleteOpen(true)}
                />

                {activeItems.map((item) => (
                  <CartItemCard
                    key={item.productId}
                    item={item}
                    selected={selectedIds.has(item.productId)}
                    onToggleSelect={toggleSelect}
                    onQuantityChange={updateQuantity}
                    onRemove={handleRemove}
                    onToggleSaveForLater={toggleSaveForLater}
                    isAuthenticated={isAuthenticated}
                    isQuantityPending={
                      pendingQuantityProductId === item.productId
                    }
                  />
                ))}

                {savedItems.length > 0 ? (
                  <div className="mt-4">
                    <h3 className="mb-3 font-display text-lg text-ink-900">
                      Saved for later ({savedItems.length})
                    </h3>
                    <div className="flex flex-col gap-4">
                      {savedItems.map((item) => (
                        <CartItemCard
                          key={item.productId}
                          item={item}
                          selected={false}
                          onToggleSelect={() => undefined}
                          onQuantityChange={updateQuantity}
                          onRemove={handleRemove}
                          onToggleSaveForLater={toggleSaveForLater}
                          isAuthenticated={isAuthenticated}
                          isQuantityPending={
                            pendingQuantityProductId === item.productId
                          }
                        />
                      ))}
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>

          {/* No summary for an empty cart ("Shipping: Free" on nothing). */}
          {isLoading || items.length > 0 ? (
            <aside className="flex flex-col gap-4">
              <OrderSummaryCard
                shippingAtCheckout
                pricing={pricing}
                itemCount={purchasableCartItems.length}
                onCheckout={() => navigate("/checkout/address")}
                canCheckout={purchasableCartItems.length > 0}
                checkoutDisabledReason={
                  purchasableCartItems.length === 0
                    ? "Add at least one available product to continue."
                    : ""
                }
                isPlacingOrder={false}
                isAuthenticated={isAuthenticated}
                isApplyingCoupon={isApplyingCoupon}
                onApplyCoupon={applyCoupon}
                onRemoveCoupon={removeCoupon}
                ctaLabel="Proceed to checkout"
              />
            </aside>
          ) : null}
        </div>

        {/* Recommendations live BELOW the grid so on mobile (single column) the
            order summary + checkout come right after the items, not after a wall
            of recommendation cards. On desktop they span full width under both
            columns. Each rail renders nothing when it has no products. */}
        {!isLoading && items.length > 0 ? (
          <div className="mt-2">
            <FrequentlyBoughtTogether
              seedProductId={activeItems[0]?.productId}
              excludeIds={items.map((item) => item.productId)}
            />
            {/* Not the products the rail above already shows. */}
            <YouMayAlsoLike
              items={activeItems}
              excludeIds={[
                ...items.map((item) => item.productId),
                ...(boughtTogether ?? []).map((product) => product.id),
              ]}
            />
            <RecentlyViewed excludeIds={items.map((item) => item.productId)} />
          </div>
        ) : null}
      </section>

      {/* Keeps the last rail clear of the fixed mobile checkout bar. */}
      {!isLoading && items.length > 0 ? (
        <div aria-hidden="true" className="h-24 lg:hidden" />
      ) : null}

      {!isLoading && items.length > 0 ? (
        <MobileCheckoutBar
          total={pricing.total - pricing.shipping}
          totalLabel="Before shipping"
          itemCount={purchasableCartItems.length}
          canCheckout={purchasableCartItems.length > 0}
          onCheckout={() => navigate("/checkout/address")}
          disabledReason={
            purchasableCartItems.length === 0
              ? "Add at least one available product to continue."
              : ""
          }
        />
      ) : null}

      <Dialog
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title="Remove selected items?"
        footer={
          <>
            <Button variant="ghost" onClick={() => setBulkDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleBulkRemove}>
              Remove {selectedIds.size} item{selectedIds.size === 1 ? "" : "s"}
            </Button>
          </>
        }
      >
        This will remove {selectedIds.size} selected item
        {selectedIds.size === 1 ? "" : "s"} from your cart. You can undo
        individual removals from the toast that appears after.
      </Dialog>
    </main>
  );
}

export default CartPage;
