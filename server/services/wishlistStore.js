import { Wishlist } from "../models/Wishlist.js";

export const getOrCreateWishlist = async (customerId) => {
  const wishlist = await Wishlist.findOne({ customerId });

  if (wishlist) {
    return wishlist;
  }

  try {
    return await Wishlist.create({ customerId, items: [] });
  } catch (error) {
    // Another request from the same customer created it a moment earlier.
    if (error?.code === 11000) {
      return Wishlist.findOne({ customerId });
    }

    throw error;
  }
};

export const addItem = async (customerId, productId) => {
  const wishlist = await getOrCreateWishlist(customerId);
  const alreadyExists = wishlist.items.some((item) => item.productId === productId);

  if (!alreadyExists) {
    wishlist.items.push({ productId });
    await wishlist.save();
  }

  return wishlist;
};

export const removeItem = async (customerId, productId) => {
  const wishlist = await getOrCreateWishlist(customerId);
  wishlist.items = wishlist.items.filter((item) => item.productId !== productId);
  await wishlist.save();
  return wishlist;
};

export const clearWishlist = async (customerId) => {
  const wishlist = await getOrCreateWishlist(customerId);
  wishlist.items = [];
  await wishlist.save();
  return wishlist;
};
