import { useQuery } from "@tanstack/react-query";
import { getProduct } from "../api/productsApi";

export function useProduct(productId) {
  return useQuery({
    queryKey: ["product", productId],
    queryFn: () => getProduct(productId),
    enabled: Boolean(productId),
    select: (data) => data.product,
    // A 404 is an answer; anything else may be a passing hiccup.
    retry: (failures, error) => error?.status !== 404 && failures < 2,
  });
}
