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

/**
 * Whether `text` contains `term`, ignoring case and accents, or sounds like it
 * (looseSearchText below). An empty term matches.
 */
export function matchesSearch(text: string | null | undefined, term: string): boolean {
  const folded = foldSearchText(term);
  if (!folded || foldSearchText(text ?? "").includes(folded)) return true;
  return looseSearchText(text ?? "").includes(looseSearchText(term));
}

/** A LIKE pattern that finds the folded term anywhere, with \, % and _ taken literally. */
export function searchLikePattern(term: string): string {
  return `%${foldSearchText(term).replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

/**
 * Letters that sound alike in Portuguese typing, folded once more on both
 * sides so common slips still find the product: "piza" finds "Pizza",
 * "arros" finds "Arroz", "hamburguer" finds "X-Burguer" (QA R3-37).
 * The SQL side (server/domain/search-text.ts) runs the same steps.
 */
export const LOOSE_FOLD_FROM = "zyk";
export const LOOSE_FOLD_TO = "sic";
/** Repeated letters count once: "pizza" and "piza" both become "pisa". */
export const LOOSE_REPEAT_PATTERN = "(.)\\1+";
/** "gue"/"gui" sound like "ge"/"gi" when typed in a hurry ("burguer"/"burger"). */
export const LOOSE_GU_PATTERN = "gu([ei])";

/** foldSearchText() plus the sound-alike steps above. */
export function looseSearchText(value: string): string {
  const folded = [...foldSearchText(value)]
    .map((char) => {
      const at = LOOSE_FOLD_FROM.indexOf(char);
      return at >= 0 ? LOOSE_FOLD_TO[at] : char;
    })
    .join("");
  return folded
    .replace(/(.)\1+/g, "$1")
    .replace(/gu([ei])/g, "g$1")
    .replace(/hamburg/g, "burg");
}

/** searchLikePattern() for the sound-alike folding. */
export function looseSearchLikePattern(term: string): string {
  return `%${looseSearchText(term).replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}
