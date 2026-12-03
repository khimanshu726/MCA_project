import { getProductById, listProducts, toPublicProduct } from "../services/productStore.js";
import { Collection } from "../models/Collection.js";
import { getFrequentlyBoughtTogether } from "../services/recommendationService.js";

const parseBoolean = (value) => {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
};

export const getProducts = async (req, res, next) => {
  try {
    const { category, q, sort, page, limit, featured, ids, collection, excludeCollected, withCollectionDesigns, categories } =
      req.query;
    const categoryList =
      typeof categories === "string"
        ? categories.split(",").map((entry) => entry.trim()).filter(Boolean).slice(0, 20)
        : undefined;
    const idList = typeof ids === "string" ? ids.split(",").map((id) => id.trim()).filter(Boolean) : undefined;

    const result = await listProducts({
      category,
      q,
      sort,
      page,
      limit: limit || idList?.length,
      featured: parseBoolean(featured),
      ids: idList,
      collection: typeof collection === "string" ? collection : undefined,
      excludeCollected: excludeCollected === "true",
      withCollectionDesigns: withCollectionDesigns === "true",
      categories: categoryList,
    });

    return res.json({ ...result, items: result.items.map(toPublicProduct) });
  } catch (error) {
    return next(error);
  }
};

export const getProductDetail = async (req, res, next) => {
  try {
    const product = await getProductById(req.params.id);

    if (!product || product.status !== "active") {
      return res.status(404).json({ message: "Product not found." });
    }

    // A design inside a live collection links back to it ("← Wedding
    // Invitation Suite") and offers its sibling designs.
    if (product.collectionId) {
      const collection = await Collection.findOne(
        { id: product.collectionId, status: "active" },
        { _id: 0, id: 1, name: 1, slug: 1 },
      ).lean();
      if (collection) {
        product.collection = collection;
      }
    }

    return res.json({ product: toPublicProduct(product) });
  } catch (error) {
    return next(error);
  }
};

export const getFrequentlyBoughtTogetherHandler = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 4, 1), 10);
    const items = await getFrequentlyBoughtTogether(req.params.id, limit);
    return res.json({ items: items.map(toPublicProduct) });
  } catch (error) {
    return next(error);
  }
};
