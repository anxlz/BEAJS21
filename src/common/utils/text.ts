// Slug From Name
export const slugify = (text: string): string =>
  text
    .normalize('NFKD')
    // Remove Accents
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    // Letters And Numbers
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');

// Number On Collision
export const uniqueSlug = async (
  base: string,
  exists: (slug: string) => Promise<boolean>,
): Promise<string> => {
  let slug = base;
  for (let number = 2; await exists(slug); number++) {
    slug = `${base}-${number}`;
  }
  return slug;
};

// Safe Regex Text
export const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Id As Text
export const idText = (id: unknown): string => String(id);
