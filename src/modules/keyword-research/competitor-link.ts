const MARKETPLACE_HOSTS =
  /(^|\.)(meesho\.com|flipkart\.com|amazon\.in|amazon\.com|myntra\.com)$/i;
const MAX_NAME_CHARS = 200;

/**
 * The product name written inside a marketplace link, e.g. meesho.com/green-floral-kurti/p/4gc4vr -> "green floral
 * kurti". The page is never requested. Null when the link has no name in it (share links) or is another site.
 */
export function productNameFromLink(link: string): string | null {
  let url: URL;
  try {
    const text = link.trim();
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (!MARKETPLACE_HOSTS.test(url.hostname)) return null;

  const parts = url.pathname.split('/').filter(Boolean);
  let slug: string | undefined;
  if (/myntra\.com$/i.test(url.hostname)) {
    // /<category>/<brand>/<name>/<id>/buy
    const id = parts.findIndex((part) => /^\d+$/.test(part));
    slug = id > 0 ? parts[id - 1] : undefined;
  } else {
    // /<name>/p/<code> (Meesho, Flipkart) or /<name>/dp/<asin> (Amazon)
    const marker = parts.findIndex((part) => part === 'p' || part === 'dp');
    slug = marker > 0 ? parts[marker - 1] : undefined;
  }
  if (!slug) return null;

  let name: string;
  try {
    name = decodeURIComponent(slug);
  } catch {
    name = slug;
  }
  name = name
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
    .toLowerCase()
    .slice(0, MAX_NAME_CHARS);
  // "s" is Meesho's own share path (/s/p/<code>), not a product.
  return name.length > 2 ? name : null;
}
