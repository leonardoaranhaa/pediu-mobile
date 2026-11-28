import { describe, expect, it } from "vitest";
import { planOptionSync, type SavedOptionGroup, type StoredOptionGroup } from "../server/domain/option-sync";

const stored: StoredOptionGroup[] = [
  { id: 1, name: "Ponto da carne", choices: [{ id: 11, name: "Mal passado" }, { id: 12, name: "Ao ponto" }] },
  { id: 2, name: "Adicionais", choices: [{ id: 21, name: "Bacon" }, { id: 22, name: "Ovo" }] },
];

const group = (name: string, choices: [string, string][], min = 0, max = 1): SavedOptionGroup => ({
  name,
  required: min > 0 ? 1 : 0,
  minChoices: min,
  maxChoices: max,
  choices: choices.map(([choice, priceDelta]) => ({ name: choice, priceDelta })),
});

describe("saving add-on groups keeps what still exists", () => {
  it("keeps every id when nothing but prices and limits change", () => {
    const plan = planOptionSync(stored, [
      group("Ponto da carne", [["Mal passado", "0"], ["Ao ponto", "0"]], 1, 1),
      group("Adicionais", [["Bacon", "6.00"], ["Ovo", "2.00"]], 0, 2),
    ]);
    expect(plan.deleteGroupIds).toEqual([]);
    expect(plan.groups).toEqual([
      expect.objectContaining({ kind: "update", id: 1, insertChoices: [], deleteChoiceIds: [] }),
      expect.objectContaining({
        kind: "update",
        id: 2,
        fields: { name: "Adicionais", required: 0, minChoices: 0, maxChoices: 2 },
        updateChoices: [
          { id: 21, name: "Bacon", priceDelta: "6.00" },
          { id: 22, name: "Ovo", priceDelta: "2.00" },
        ],
      }),
    ]);
  });

  it("adds new choices and removes the ones taken out", () => {
    const plan = planOptionSync(stored, [group("Adicionais", [["Ovo", "2.00"], ["Picles", "1.50"]], 0, 3)]);
    expect(plan.deleteGroupIds).toEqual([1]);
    expect(plan.groups[0]).toMatchObject({
      kind: "update",
      id: 2,
      updateChoices: [{ id: 22, name: "Ovo", priceDelta: "2.00" }],
      insertChoices: [{ name: "Picles", priceDelta: "1.50" }],
      deleteChoiceIds: [21],
    });
  });

  it("matches names regardless of case and spaces, and creates new groups", () => {
    const plan = planOptionSync(stored, [
      group(" ponto DA carne ", [["ao ponto", "0"]], 1, 1),
      group("Bebida", [["Refrigerante", "6.00"]]),
    ]);
    expect(plan.groups[0]).toMatchObject({ kind: "update", id: 1, updateChoices: [{ id: 12 }], deleteChoiceIds: [11] });
    expect(plan.groups[1]).toEqual({
      kind: "insert",
      fields: { name: "Bebida", required: 0, minChoices: 0, maxChoices: 1 },
      insertChoices: [{ name: "Refrigerante", priceDelta: "6.00" }],
    });
    expect(plan.deleteGroupIds).toEqual([2]);
  });

  it("pairs repeated names one to one", () => {
    const twice: StoredOptionGroup[] = [{ id: 5, name: "Sabor", choices: [{ id: 51, name: "Queijo" }, { id: 52, name: "Queijo" }] }];
    const plan = planOptionSync(twice, [group("Sabor", [["Queijo", "0"]], 1, 1)]);
    expect(plan.groups[0]).toMatchObject({ updateChoices: [{ id: 51 }], deleteChoiceIds: [52] });
  });
});
