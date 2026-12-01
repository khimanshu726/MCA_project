/**
 * A product's page address. Uses the readable slug ("rajwada-om-wedding-card")
 * when the product has one, so shared links and Google show the product's
 * name; the id still works (the server looks a product up by either).
 */
export const productPath = (product) => `/products/${product?.slug || product?.id}`;
