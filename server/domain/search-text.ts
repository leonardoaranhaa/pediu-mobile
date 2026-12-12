import { sql, type SQL } from "drizzle-orm";
import { SEARCH_FOLD_FROM, SEARCH_FOLD_TO } from "../../shared/search-text";

export { foldSearchText, searchLikePattern } from "../../shared/search-text";

/** The column lower-cased and without accents, to compare with searchLikePattern(). */
export function foldedColumn(column: unknown): SQL {
  return sql`translate(lower(${column}), ${SEARCH_FOLD_FROM}, ${SEARCH_FOLD_TO})`;
}
