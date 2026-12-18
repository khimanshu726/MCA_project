import { useCallback, useEffect, useState } from "react";
import { listCheckoutDesigns, removeCheckoutDesigns } from "../customizer/checkoutDesigns";

/**
 * The studio designs that go with what is being bought: those of the cart, or
 * the one design of a Buy Now purchase (`buyNowKey`).
 */
export function useCheckoutDesigns({ isBuyNow, buyNowKey }) {
  const [designs, setDesigns] = useState(null);

  useEffect(() => {
    let isCurrent = true;
    const load = async () => {
      if (!isBuyNow) return listCheckoutDesigns({ scope: "cart" });
      return buyNowKey ? listCheckoutDesigns({ scope: "buynow", key: buyNowKey }) : [];
    };
    load().then((found) => {
      if (isCurrent) setDesigns(found);
    });
    return () => {
      isCurrent = false;
    };
  }, [isBuyNow, buyNowKey]);

  const removeDesign = useCallback(async (id) => {
    await removeCheckoutDesigns([id]);
    setDesigns((current) => (current || []).filter((design) => design.id !== id));
  }, []);

  return { designs: designs || [], isLoading: designs === null, removeDesign };
}
