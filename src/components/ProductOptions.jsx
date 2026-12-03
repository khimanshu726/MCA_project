import { setProductOption, useProductOptions } from "../utils/productOptions";

/**
 * Size and colour on apparel and bags, chosen on the product page: a T-shirt
 * had no size choice at all. Values come from the product's print template
 * (the same choices the design studio offers) and are sent with the order.
 */
function ProductOptions({ product, template }) {
  const chosen = useProductOptions(product.id) || {};

  return (
    <div className="product-options">
      {template.options.map((option) => {
        const value = chosen[option.label] || "";
        return (
          <fieldset key={option.id} className="product-option">
            <legend>
              {option.label}
              {value ? <span>: {value}</span> : null}
            </legend>
            <div className="product-option-values" role="radiogroup" aria-label={option.label}>
              {option.values.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  role="radio"
                  aria-checked={value === entry}
                  className={value === entry ? "is-selected" : undefined}
                  onClick={() => setProductOption(product.id, option.label, entry)}
                >
                  {entry}
                </button>
              ))}
            </div>
            {!value ? (
              <p className="product-option-hint">Not chosen yet; we&rsquo;ll confirm with you before printing.</p>
            ) : null}
          </fieldset>
        );
      })}
    </div>
  );
}

export default ProductOptions;
