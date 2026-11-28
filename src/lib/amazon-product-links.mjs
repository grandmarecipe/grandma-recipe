/**
 * A stable, browser-safe product ID shared by recipe cards and Pinterest links.
 * Use the affiliate URL as identity so title edits and product reordering do not
 * break previously shared anchors. No manual anchor field is needed for new picks.
 * @param {{affiliateUrl: string}} product
 */
export function getAmazonProductAnchorId(product) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < product.affiliateUrl.length; index++) {
    hash = Math.imul(hash ^ product.affiliateUrl.charCodeAt(index), 0x01000193);
  }
  return `amazon-product-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * @param {string} slug
 * @param {{affiliateUrl: string}} product
 */
export function getAmazonProductRecipeLink(slug, product) {
  return `https://www.grandmarecipe.com/${encodeURIComponent(slug)}/#${getAmazonProductAnchorId(product)}`;
}
