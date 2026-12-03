import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import Seo from "../components/Seo";
import ProductCard from "../components/ProductCard";
import CollectionCard from "../components/CollectionCard";
import { useProducts } from "../hooks/useProducts";
import { useCollections } from "../hooks/useCollections";
import { designTypeCounts } from "./CollectionPage";
import { categoryFamily, categoryInfo, categoryLabel, categoryMenu, occasionListing, parentCategory } from "../data";

// Stable fallback so memoised values depending on the list don't recompute
// on every render while the query is still loading.
const EMPTY_LIST = [];

// Categories that have something to buy, in the header's order, each under
// its customer-facing name; a sub-category (Wedding Cards) counts under the
// header category it belongs to (Invitations). Anything not in the menu goes last.
export const categoryOptionsFromItems = (items) => {
  const present = new Set(items.map((product) => parentCategory(product.category)).filter(Boolean));
  const known = categoryMenu.filter((item) => present.has(item.category)).map((item) => item.category);
  const extra = [...present].filter((category) => !known.includes(category)).sort();
  return [...known, ...extra].map((category) => ({ value: category, label: categoryLabel(category) }));
};

function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // An occasion (/products?occasion=shop-opening) lists several categories.
  const occasion = occasionListing(searchParams.get("occasion"));
  const category = occasion ? "All" : (searchParams.get("category") ?? "All");
  const query = searchParams.get("q") ?? "";
  const sort = searchParams.get("sort") ?? "featured";
  const activeType = searchParams.get("type") ?? "All";

  // Searching happens from the header's search box, which sets ?q=.

  // Two ways to show a listing:
  // - A category page lists every design straight away, including those
  //   inside collections (Photo Gifts' frames, Invitations' wedding cards). A
  //   header category with categories under it (Invitations, which holds
  //   Wedding Cards) lists them all together.
  // - All products keeps one card per collection. A search finds designs one by one.
  const family = occasion ? occasion.categories : category === "All" ? [category] : categoryFamily(category);
  const isCategoryView = (occasion || category !== "All") && !query;
  const { data, isLoading, isError, refetch } = useProducts({
    category,
    categories: isCategoryView && family.length > 1 ? family : undefined,
    q: query,
    limit: 100,
    excludeCollected: !isCategoryView,
    withCollectionDesigns: isCategoryView,
  });
  const items = data?.items ?? EMPTY_LIST;
  const { data: collections = EMPTY_LIST } = useCollections({
    category,
    enabled: !query && !isCategoryView,
  });
  const visibleCollections = query || isCategoryView ? EMPTY_LIST : collections;

  // Fetched independently of the active category filter so the chip row
  // doesn't collapse to a single option once a category is selected.
  const { data: allProductsData } = useProducts({ limit: 100 });
  const categoryOptions = useMemo(
    () => categoryOptionsFromItems(allProductsData?.items ?? []),
    [allProductsData],
  );

  // A category page narrows by design type (Royal, Floral…) when its designs
  // have more than one; the category itself is chosen in the header.
  const typeChips = useMemo(() => (isCategoryView ? designTypeCounts(items) : EMPTY_LIST), [isCategoryView, items]);
  const typeFilter = typeChips.length > 1 && activeType !== "All" ? activeType : null;

  const visibleProducts = useMemo(() => {
    const sortedProducts = typeFilter ? items.filter((item) => item.designType === typeFilter) : [...items];

    if (sort === "price-low") {
      sortedProducts.sort((first, second) => first.price - second.price);
    } else if (sort === "price-high") {
      sortedProducts.sort((first, second) => second.price - first.price);
    } else if (sort === "name") {
      sortedProducts.sort((first, second) => first.name.localeCompare(second.name));
    }

    return sortedProducts;
  }, [items, sort, typeFilter]);

  // On the default Featured order, products the admin marked Featured lead the
  // grid, then collection cards, then the rest (the server already returns
  // featured products first). Other sorts keep collections at the front.
  const leadingProducts = sort === "featured" ? visibleProducts.filter((product) => product.featured) : EMPTY_LIST;
  const trailingProducts = leadingProducts.length
    ? visibleProducts.filter((product) => !product.featured)
    : visibleProducts;

  const resultCount = visibleProducts.length + visibleCollections.length;
  const isAll = category === "All" && !occasion;
  const label = occasion ? occasion.title : isAll ? "All products" : categoryLabel(category);
  const intro = occasion
    ? occasion.description
    : isAll
    ? "Business cards, wedding cards, packaging and more: designed online, printed in Purnia, delivered across India."
    : categoryInfo(category)?.description || `Custom ${label.toLowerCase()}, designed online and printed to order.`;

  const updateParams = (changes) => {
    const nextParams = new URLSearchParams(searchParams);

    Object.entries(changes).forEach(([key, value]) => {
      if (!value || value === "All" || value === "featured") {
        nextParams.delete(key);
      } else {
        nextParams.set(key, value);
      }
    });

    setSearchParams(nextParams);
  };

  return (
    <main className="page-stack">
      {occasion ? (
        <Seo
          title={`Print for ${occasion.title}`}
          description={occasion.description}
          path={`/products?occasion=${occasion.id}`}
        />
      ) : category && category !== "All" ? (
        <Seo
          title={label}
          description={`Shop custom ${label.toLowerCase()} at Elite Impressions — design online, order in bulk, and reorder fast.`}
          path={`/products?category=${encodeURIComponent(category)}`}
        />
      ) : (
        <Seo
          title="Shop All Print Products"
          description="Browse Elite Impressions' full catalog — business cards, banners, invitations, wedding cards, packaging, merchandise, and institutional supplies."
          path="/products"
        />
      )}
      <section className="section-panel listing-page">
        {/* A compact title line with the result count beside it, one line of
            description, then one slim row of controls, so products start on
            the first screen. */}
        <div className="listing-head">
          <div className="listing-title-row">
            <h1>{label}</h1>
            {!isLoading && !isError ? (
              <span className="listing-facts">
                {resultCount} {resultCount === 1 ? "result" : "results"}
                {typeFilter ? ` · ${typeFilter}` : ""}
                {query ? ` for "${query}"` : ""}
              </span>
            ) : null}
          </div>
          <p className="listing-desc">{intro}</p>
        </div>

        <div className={`listing-bar${isAll ? " is-all" : ""}`}>
          {/* Design-type chips (category pages) share the row with Sort. */}
          {typeChips.length > 1 ? (
            <div className="category-chip-row" role="group" aria-label="Design types">
              {[{ type: "All", count: items.length }, ...typeChips].map(({ type, count }) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={type === activeType}
                  className={`category-chip ${type === activeType ? "active" : ""}`}
                  onClick={() => updateParams({ type })}
                >
                  {type} <span className="chip-count">{count}</span>
                </button>
              ))}
            </div>
          ) : null}
          {isAll ? (
            <div className="listing-sort">
              <label htmlFor="catalog-category">Category</label>
              <select
                id="catalog-category"
                value="All"
                onChange={(event) => updateParams({ category: event.target.value, type: "" })}
              >
                <option value="All">All categories</option>
                {categoryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="listing-sort">
            <label htmlFor="catalog-sort">Sort by</label>
            <select id="catalog-sort" value={sort} onChange={(event) => updateParams({ sort: event.target.value })}>
              <option value="featured">Featured</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
              <option value="name">Name</option>
            </select>
          </div>
        </div>

        {isLoading ? (
          // Card-shaped skeletons that mirror the real .product-card (4/3 media +
          // content), so the grid doesn't jump when products arrive — the catalog
          // is the busiest page and previously showed a bare "Loading…" line.
          <div className="product-grid" aria-hidden="true">
            {Array.from({ length: 8 }).map((_, index) => (
              <article key={index} className="product-card">
                <div className="product-card-media">
                  <div className="image-shell ratio-square">
                    <div className="image-skeleton" />
                  </div>
                </div>
                <div className="card-content">
                  <span className="skeleton-bar" style={{ width: "38%", height: "0.7rem" }} />
                  <span className="skeleton-bar" style={{ width: "82%", height: "1.15rem" }} />
                  <span className="skeleton-bar" style={{ width: "100%" }} />
                  <span className="skeleton-bar" style={{ width: "46%", height: "1.25rem" }} />
                </div>
              </article>
            ))}
          </div>
        ) : isError ? (
          <div className="empty-state-card">
            <p className="eyebrow">Something went wrong</p>
            <h3>We couldn&rsquo;t load the catalog.</h3>
            <button type="button" className="secondary-button" onClick={() => refetch()}>
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="product-grid">
              {leadingProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
              {visibleCollections.map((collection) => (
                <CollectionCard key={`collection-${collection.id}`} collection={collection} />
              ))}
              {trailingProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {!visibleProducts.length && !visibleCollections.length ? (
              <div className="empty-state-card">
                <p className="eyebrow">No products found</p>
                <h3>Try a broader category or a shorter search term.</h3>
              </div>
            ) : null}
          </>
        )}
      </section>
    </main>
  );
}

export default ProductsPage;
