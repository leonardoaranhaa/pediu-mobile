import { sql, type SQL } from "drizzle-orm";
import {
  LOOSE_FOLD_FROM,
  LOOSE_FOLD_TO,
  LOOSE_GU_PATTERN,
  LOOSE_REPEAT_PATTERN,
  SEARCH_FOLD_FROM,
  SEARCH_FOLD_TO,
} from "../../shared/search-text";

export {
  foldSearchText,
  looseSearchLikePattern,
  looseSearchText,
  searchLikePattern,
  typoSearchLikePatterns,
} from "../../shared/search-text";

/** The column lower-cased and without accents, to compare with searchLikePattern(). */
export function foldedColumn(column: unknown): SQL {
  return sql`translate(lower(${column}), ${SEARCH_FOLD_FROM}, ${SEARCH_FOLD_TO})`;
}

/** The column folded like looseSearchText(), to compare with looseSearchLikePattern() (QA R3-37). */
export function looseFoldedColumn(column: unknown): SQL {
  const translated = sql`translate(lower(${column}), ${SEARCH_FOLD_FROM + LOOSE_FOLD_FROM}, ${SEARCH_FOLD_TO + LOOSE_FOLD_TO})`;
  const singled = sql`regexp_replace(${translated}, ${LOOSE_REPEAT_PATTERN}, ${"\\1"}, 'g')`;
  const soft = sql`regexp_replace(${singled}, ${LOOSE_GU_PATTERN}, ${"g\\1"}, 'g')`;
  return sql`replace(${soft}, 'hamburg', 'burg')`;
}
