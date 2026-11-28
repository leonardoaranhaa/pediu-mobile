/**
 * Turns the add-on groups a merchant saved into changes to what is stored,
 * keeping the id of every group and choice that still exists. Carts and open
 * checkouts carry choice ids, so recreating everything on each save (as before)
 * made a bag with that product fail with "Essa opção não faz parte deste produto".
 *
 * Groups and choices are matched by name, ignoring case and surrounding spaces.
 * A renamed choice is treated as a new one.
 */

export type StoredOptionGroup = {
  id: number;
  name: string;
  choices: { id: number; name: string }[];
};

export type SavedOptionGroup = {
  name: string;
  required: number;
  minChoices: number;
  maxChoices: number;
  choices: { name: string; priceDelta: string }[];
};

type GroupFields = Omit<SavedOptionGroup, "choices">;

export type OptionGroupChange =
  | {
      kind: "update";
      id: number;
      fields: GroupFields;
      updateChoices: { id: number; name: string; priceDelta: string }[];
      insertChoices: { name: string; priceDelta: string }[];
      deleteChoiceIds: number[];
    }
  | {
      kind: "insert";
      fields: GroupFields;
      insertChoices: { name: string; priceDelta: string }[];
    };

export type OptionSyncPlan = {
  deleteGroupIds: number[];
  groups: OptionGroupChange[];
};

const sameName = (left: string, right: string) =>
  left.trim().toLocaleLowerCase("pt-BR") === right.trim().toLocaleLowerCase("pt-BR");

export function planOptionSync(stored: StoredOptionGroup[], saved: SavedOptionGroup[]): OptionSyncPlan {
  const freeGroups = [...stored];
  const groups = saved.map((group): OptionGroupChange => {
    const { choices, ...fields } = group;
    const index = freeGroups.findIndex((item) => sameName(item.name, group.name));
    if (index < 0) return { kind: "insert", fields, insertChoices: choices };

    const [match] = freeGroups.splice(index, 1);
    const freeChoices = [...match.choices];
    const updateChoices: { id: number; name: string; priceDelta: string }[] = [];
    const insertChoices: { name: string; priceDelta: string }[] = [];
    for (const choice of choices) {
      const found = freeChoices.findIndex((item) => sameName(item.name, choice.name));
      if (found < 0) {
        insertChoices.push(choice);
        continue;
      }
      const [kept] = freeChoices.splice(found, 1);
      updateChoices.push({ id: kept.id, name: choice.name, priceDelta: choice.priceDelta });
    }
    return {
      kind: "update",
      id: match.id,
      fields,
      updateChoices,
      insertChoices,
      deleteChoiceIds: freeChoices.map((item) => item.id),
    };
  });
  return { deleteGroupIds: freeGroups.map((item) => item.id), groups };
}
