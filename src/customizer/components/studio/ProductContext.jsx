import { ChevronRight, Clock, MessageCircle, ShieldCheck } from "lucide-react";
import PropertyCard from "./PropertyCard.jsx";
import OptionField from "./OptionField.jsx";
import ResponsiveImage from "../../../components/ResponsiveImage.jsx";
import QuantitySelector from "../../../components/ui/QuantitySelector.jsx";
import { currencyFormatter } from "../../../components/ui/PriceDisplay.jsx";
import { getUnitPrice } from "../../../utils/tierPricing";
import { formatLeadTime } from "../../../utils/leadTime";
import { whatsappUrl } from "../../../config/business";

/**
 * Inspector content when nothing is selected: what am I printing, on what,
 * how many, what will it cost.
 *
 * The identity block is intentionally untitled — the inspector header
 * already says "Product", and repeating it produced a literal
 * "PRODUCT / PRODUCT / Storefront Banner" stack.
 *
 * The estimate is a LINE estimate only. computeClientCartPricing exists,
 * but its platform fee and shipping are cart-wide (shipping is waived over
 * ₹1000 across every item), so a studio-only total would contradict
 * checkout for anyone with a non-empty cart. Show the one number that can
 * be stated truthfully, and say where the rest is decided.
 */
function ProductContext({
  product,
  template,
  design,
  quantity,
  onQuantityChange,
  actions,
  onOpenProductPicker,
}) {
  const minQty = product.minimumOrderQty || 1;
  const unitPrice = getUnitPrice(product, quantity);
  const lineTotal = unitPrice * quantity;
  const sideLabels = template.sides.map((side) => side.label).join(" + ");
  const leadTime = formatLeadTime(product.leadTime);

  return (
    <div className="flex flex-col gap-3">
      {/* Identity — no heading; the panel header already names this.
          The trigger opens a picker VIEW inside this panel rather than a
          floating dropdown, so it cannot spill onto the canvas. */}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={onOpenProductPicker}
          aria-label={`${product.name}: change product`}
          className="flex w-full items-center gap-2.5 rounded-lg bg-ink-50 p-2 text-left transition-colors duration-150 hover:bg-ink-100"
        >
          <span className="size-9 shrink-0 overflow-hidden rounded-lg bg-white">
            <ResponsiveImage
              src={product.images?.[0]}
              alt=""
              aspectClassName="ratio-square"
              width={36}
            />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink-900">
            {product.name}
          </span>
          <ChevronRight
            size={14}
            className="shrink-0 text-ink-400"
            aria-hidden="true"
          />
        </button>

        <div className="flex flex-col gap-0.5 px-0.5">
          <span className="block text-sm font-medium text-ink-900">
            {template.label}
          </span>
          <span className="block text-xs text-ink-400">
            <span className="tabular-nums">
              {template.trim.width} × {template.trim.height} mm
            </span>
            {" · "}
            {sideLabels}
          </span>
        </div>
      </div>

      {template.options.length > 0 && (
        <PropertyCard title="Options">
          <div className="flex flex-col gap-3">
            {template.options.map((option) => (
              <OptionField
                key={option.id}
                option={option}
                value={design.options[option.id]}
                onChange={actions.setOption}
              />
            ))}
          </div>
          <span className="block mt-3 text-xs leading-relaxed text-ink-400">
            Sent to production with your order. These don&rsquo;t change the
            price.
          </span>
        </PropertyCard>
      )}

      <PropertyCard title="Quantity">
        <div className="flex items-center justify-between gap-2">
          <QuantitySelector
            value={quantity}
            onChange={onQuantityChange}
            min={minQty}
            max={100000}
            step={
              Number.isInteger(product.quantityStep) && product.quantityStep > 1
                ? product.quantityStep
                : 1
            }
            ariaLabel="Print quantity"
          />
          {minQty > 1 ? (
            <span className="text-xs text-ink-400">Min {minQty}</span>
          ) : null}
        </div>
      </PropertyCard>

      <PropertyCard title="Estimate">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-ink-400 tabular-nums">
            {currencyFormatter.format(unitPrice)} × {quantity}
          </span>
          <span className="text-base font-semibold tabular-nums text-ink-900">
            {currencyFormatter.format(lineTotal)}
          </span>
        </div>
        <span className="block mt-2 text-xs leading-relaxed text-ink-400">
          Taxes &amp; shipping calculated at checkout.
        </span>
      </PropertyCard>

      {/* Reassurance next to the price: when it arrives, that a person checks
          the file, and where to get help. */}
      <ul
        className="flex flex-col gap-2 rounded-xl bg-sage-100/60 p-3 text-xs leading-snug text-ink-700"
        aria-label="Before you order"
      >
        {leadTime ? (
          <li className="flex items-center gap-2">
            <Clock
              size={14}
              className="shrink-0 text-sage-600"
              aria-hidden="true"
            />
            <span className="font-medium text-ink-900">{leadTime}</span>
          </li>
        ) : null}
        <li className="flex items-center gap-2">
          <ShieldCheck
            size={14}
            className="shrink-0 text-sage-600"
            aria-hidden="true"
          />
          Our designer checks every file before printing
        </li>
        <li className="flex items-center gap-2">
          <MessageCircle
            size={14}
            className="shrink-0 text-[#178f47]"
            aria-hidden="true"
          />
          <a
            href={whatsappUrl(
              `Hi Elite Impressions, I need help with my ${product.name} design.`,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#178f47] underline"
          >
            Need help? WhatsApp us
          </a>
        </li>
      </ul>
    </div>
  );
}

export default ProductContext;
