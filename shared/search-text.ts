/**
 * Accented letters Portuguese text uses, and the plain letter each one folds
 * to. Search compares both sides folded, so "acai" finds "Açaí" and "pao"
 * finds "Pão" (on the server through SQL translate(), no extension needed).
 */
export const SEARCH_FOLD_FROM = "áàâãäåéèêëíìîïóòôõöúùûüçñýÿ";
export const SEARCH_FOLD_TO = "aaaaaaeeeeiiiiooooouuuucnyy";

/** Lower case, without accents and with single spaces: how a search term is compared. */
export function foldSearchText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Whether `text` contains `term`, ignoring case and accents. An empty term matches. */
export function matchesSearch(text: string | null | undefined, term: string): boolean {
  const folded = foldSearchText(term);
  return !folded || foldSearchText(text ?? "").includes(folded);
}

/** A LIKE pattern that finds the folded term anywhere, with \, % and _ taken literally. */
export function searchLikePattern(term: string): string {
  return `%${foldSearchText(term).replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
