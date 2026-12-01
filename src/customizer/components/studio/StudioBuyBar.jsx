import { memo } from "react";
import { ChevronUp, Loader2, ShoppingBag, Zap } from "lucide-react";
import ResponsiveImage from "../../../components/ResponsiveImage.jsx";
import { currencyFormatter } from "../../../components/ui/PriceDisplay.jsx";
import { getUnitPrice } from "../../../utils/tierPricing";
import { formatLeadTime } from "../../../utils/leadTime";

/**
 * Phones and tablets: what is being bought and the two ways to buy it, in
 * one bar above the tool bar. The desktop shows the same facts in the
 * inspector; on a phone that panel is hidden, which left the studio with no
 * product name, price or quantity anywhere. "Details" opens the product
 * sheet (options, quantity, change product).
 */
function StudioBuyBar({
  product,
  quantity,
  onOpenDetails,
  onAddToCart,
  onBuyNow,
  isExporting,
}) {
  const unitPrice = getUnitPrice(product, quantity);
  // When it will be ready, right beside Buy now; the full reassurance (file
  // check, WhatsApp help) is one tap away in the product sheet.
  const leadTime = formatLeadTime(product.leadTime);
  return (
    <div className="flex w-full min-w-0 items-center gap-2 px-3">
      <button
        type="button"
        onClick={onOpenDetails}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1 text-left hover:bg-ink-50"
        aria-label={`${product.name}: options, quantity and product`}
      >
        <span className="size-10 shrink-0 overflow-hidden rounded-lg bg-ink-50">
          <ResponsiveImage
            src={product.images?.[0]}
            alt=""
            aspectClassName="ratio-square"
            width={80}
            fit="contain"
          />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-xs font-semibold text-ink-900">
            {product.name}
          </span>
          <span className="truncate text-[11px] text-ink-500 tabular-nums">
            {currencyFormatter.format(unitPrice)} × {quantity} ={" "}
            <span className="font-semibold text-ink-900">
              {currencyFormatter.format(unitPrice * quantity)}
            </span>
          </span>
          <span className="flex min-w-0 items-center gap-0.5 text-[11px] font-semibold text-brand-600">
            <span className="truncate">{leadTime || "Options & quantity"}</span>
            <ChevronUp size={11} className="shrink-0" aria-hidden="true" />
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={onAddToCart}
        disabled={isExporting}
        aria-label="Add to cart"
        className="flex h-11 w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg bg-ink-100 text-[10px] font-semibold text-ink-800 disabled:opacity-60"
      >
        <ShoppingBag size={15} aria-hidden="true" />
        <span className="leading-none">Cart</span>
      </button>
      <button
        type="button"
        onClick={onBuyNow}
        disabled={isExporting}
        className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-semibold text-white shadow-panel disabled:opacity-60"
      >
        {isExporting ? (
          <Loader2 size={14} className="animate-spin" aria-hidden="true" />
        ) : (
          <Zap size={14} aria-hidden="true" />
        )}
        Buy now
      </button>
    </div>
  );
}

export default memo(StudioBuyBar);
