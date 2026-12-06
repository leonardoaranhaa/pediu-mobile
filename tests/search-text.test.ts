import { describe, expect, it } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { foldedColumn } from "../server/domain/search-text";
import {
  SEARCH_FOLD_FROM,
  SEARCH_FOLD_TO,
  foldSearchText,
  matchesSearch,
  searchLikePattern,
} from "../shared/search-text";

describe("accent-insensitive search (R2-22)", () => {
  it("folds case, accents and spaces", () => {
    expect(foldSearchText("  Açaí   500 ML ")).toBe("acai 500 ml");
    expect(foldSearchText("PÃO de Queijo")).toBe("pao de queijo");
    expect(foldSearchText("Feijão à moda")).toBe("feijao a moda");
  });

  it("matches with or without accents on either side", () => {
    expect(matchesSearch("Açaí 500 ml", "acai")).toBe(true);
    expect(matchesSearch("Acai 500 ml", "AÇAÍ")).toBe(true);
    expect(matchesSearch("Pão francês", "pao")).toBe(true);
    expect(matchesSearch("Refrigerante", "suco")).toBe(false);
    expect(matchesSearch("Qualquer coisa", "   ")).toBe(true);
  });

  it("keeps the SQL translate() table in step with the folding used for the term", () => {
    expect([...SEARCH_FOLD_FROM]).toHaveLength([...SEARCH_FOLD_TO].length);
    [...SEARCH_FOLD_FROM].forEach((char, i) => {
      expect(foldSearchText(char)).toBe([...SEARCH_FOLD_TO][i]);
    });
  });

  it("builds a LIKE pattern that takes wildcards literally", () => {
    expect(searchLikePattern(" Açaí ")).toBe("%acai%");
    expect(searchLikePattern("50%_off")).toBe("%50\\%\\_off%");
  });

  it("folds the column in SQL with lower() and translate()", () => {
    const query = new PgDialect().sqlToQuery(sql`${foldedColumn(sql.raw('"name"'))} LIKE ${searchLikePattern("açaí")}`);
    expect(query.sql).toBe('translate(lower("name"), $1, $2) LIKE $3');
    expect(query.params).toEqual([SEARCH_FOLD_FROM, SEARCH_FOLD_TO, "%acai%"]);
  });
});
