import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Seo from "../components/Seo";
import DesignStudio from "../customizer/components/DesignStudio.jsx";
import StudioLoading from "../customizer/components/studio/StudioLoading.jsx";
import { getTemplateForProduct, isCustomizableProduct } from "../customizer/templates.js";
import { loadDraft } from "../customizer/hooks/useAutosave.js";
import { getDesignById } from "../api/designsApi.js";
import { useProducts } from "../hooks/useProducts";
import { useProduct } from "../hooks/useProduct";
import { useUserAuth } from "../context/UserAuthContext";

/**
 * Design Studio host. The studio fills the viewport below the site header
 * — a workspace, not a marketing page. Designs arrive three ways: fresh,
 * recovered from the autosave draft, or hydrated from a saved
 * "My Designs" document (?design=<id>).
 */
function CustomizePage() {
  const { productId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { token, isAuthenticated } = useUserAuth();

  const designId = searchParams.get("design");

  const { data: productsData, isLoading: isListLoading } = useProducts({ limit: 100 });
  // Only products with a canvas of their own: ready-made designs in a
  // collection (wedding cards, framed artworks) are ordered as they are.
  const items = useMemo(() => (productsData?.items ?? []).filter(isCustomizableProduct), [productsData]);

  const [selectedProductId, setSelectedProductId] = useState(productId || "");

  useEffect(() => {
    if (productId) {
      setSelectedProductId(productId);
    } else if (!selectedProductId && items.length > 0) {
      // With no product in the URL, start on a visiting card: the most
      // common thing people design, rather than whatever sorts first.
      const start = items.find((item) => item.category === "Visiting Cards") || items[0];
      setSelectedProductId(start.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, items]);

  const {
    data: selectedProduct,
    isLoading: isProductLoading,
    isError: isProductError,
    refetch: refetchProduct,
  } = useProduct(selectedProductId);

  const savedDesignQuery = useQuery({
    queryKey: ["design", designId],
    queryFn: () => getDesignById(token, designId),
    enabled: Boolean(designId && isAuthenticated && token),
  });

  const handleProductChange = (nextId) => {
    setSelectedProductId(nextId);
    // Drop any ?design= param — a saved design belongs to its product.
    navigate(`/customize/${nextId}`, { replace: true });
  };

  // The studio opens as soon as its own product is known; the product list
  // (only needed for switching) keeps loading in the picker.
  const waitingForProduct = selectedProductId ? isProductLoading && !selectedProduct : isListLoading;
  if (waitingForProduct) {
    return <StudioLoading message="Loading the design studio…" />;
  }

  if (designId && savedDesignQuery.isLoading) {
    return <StudioLoading message="Opening your saved design…" />;
  }

  const template = getTemplateForProduct(selectedProduct);
  const savedDesign = savedDesignQuery.data || null;
  const draft = !savedDesign && selectedProduct ? loadDraft(selectedProduct.id) : null;
  const initialDesign = savedDesign?.state || draft?.design || null;

  if (!selectedProduct) {
    return (
      <main className="page-stack">
        <section className="section-panel">
          {isProductError ? (
            <>
              <p className="section-copy">We couldn&rsquo;t load this product just now.</p>
              <div className="action-row">
                <button type="button" className="primary-button" onClick={() => refetchProduct()}>
                  Try again
                </button>
              </div>
            </>
          ) : (
            <p className="section-copy">Select a product to start designing.</p>
          )}
        </section>
      </main>
    );
  }

  // No wrapper and no viewport math: StudioShell claims the full dvh itself.
  // The old `calc(100dvh - 150px)` guessed at the storefront chrome and
  // guessed wrong (promo + header measure 206px), so the editor overflowed
  // into the footer.
  return (
    <>
      {/* All /customize routes share one canonical — the studio is a single tool,
          not thousands of per-product pages to index separately. */}
      <Seo
        title="Design Studio — Customize Your Print"
        description="Design your print online: start from a template, upload your own artwork, and see a live preview before you order."
        path="/customize"
      />
      <DesignStudio
        key={`${selectedProduct.id}:${savedDesign?.id || "new"}`}
        product={selectedProduct}
        template={template}
        initialDesign={initialDesign}
        initialDesignId={savedDesign?.id || null}
        initialDesignName={savedDesign?.name || null}
        recoveredDraft={Boolean(draft && !savedDesign)}
        products={items}
        isProductListLoading={isListLoading}
        onProductChange={handleProductChange}
      />
    </>
  );
}

export default CustomizePage;
