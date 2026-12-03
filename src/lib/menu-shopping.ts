import type { MealPlanBlockDTO } from "@/lib/app-types";
import type { IngredientDTO } from "@/lib/planner";

export interface MenuShoppingLine {
  ingredientId: number;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  packLabel: string;
  packsToBuy: number;
  estimatedTotalIdr: number;
  checked: boolean;
}

export interface MenuShoppingSection {
  key: string;
  label: string;
  title: string;
  servingsCount: number;
  lines: MenuShoppingLine[];
  totalIdr: number;
}

const CATEGORY_ORDER: Record<string, number> = {
  Protein: 1,
  "Sayur & Pelengkap": 2,
  "Bumbu & Rempah": 3,
  Sembako: 4,
};

const DAYS_EN: Record<string, string> = {
  senin: "Mon",
  selasa: "Tue",
  rabu: "Wed",
  kamis: "Thu",
  jumat: "Fri",
  sabtu: "Sat",
  minggu: "Sun",
};

function dayLabel(label: string, lang: "id" | "en"): string {
  if (lang !== "en") return label;
  return label.replace(
    /(senin|selasa|rabu|kamis|jumat|sabtu|minggu)/gi,
    (day) => DAYS_EN[day.toLowerCase()] ?? day
  );
}

export function buildMenuShopping(
  blocks: MealPlanBlockDTO[],
  checkedMap: Map<number, boolean>,
  riceIngredient?: IngredientDTO,
  totalWeeklyPortions = 0,
  lang: "id" | "en" = "id"
): { sections: MenuShoppingSection[]; totalIdr: number } {
  const sections: MenuShoppingSection[] = blocks.map((block) => {
    const recipe = block.recipe;
    const ratio =
      recipe.baseServings > 0 ? block.servingsCount / recipe.baseServings : 1;
    const ingredients = [...recipe.ingredients].sort((a, b) => {
      const catA = CATEGORY_ORDER[a.ingredient.category] ?? 9;
      const catB = CATEGORY_ORDER[b.ingredient.category] ?? 9;
      if (catA !== catB) return catA - catB;
      return a.ingredient.name.localeCompare(b.ingredient.name, "id");
    });
    const lines: MenuShoppingLine[] = ingredients.map((ri) => {
      const quantity = Math.round(ri.quantity * ratio * 10) / 10;
      const packsToBuy =
        ri.ingredient.packSize > 0
          ? Math.ceil(quantity / ri.ingredient.packSize)
          : 1;
      return {
        ingredientId: ri.ingredient.id,
        name: ri.ingredient.name,
        category: ri.ingredient.category,
        unit: ri.ingredient.unit,
        quantity,
        packLabel: ri.ingredient.packLabel,
        packsToBuy,
        estimatedTotalIdr: packsToBuy * ri.ingredient.priceIdr,
        checked: checkedMap.get(ri.ingredient.id) ?? false,
      };
    });
    return {
      key: `block-${block.id}`,
      label: dayLabel(block.label, lang),
      title: recipe.title,
      servingsCount: block.servingsCount,
      lines,
      totalIdr: lines.reduce((sum, line) => sum + line.estimatedTotalIdr, 0),
    };
  });

  if (riceIngredient && totalWeeklyPortions > 0) {
    const quantity = Math.round(totalWeeklyPortions * 125 * 10) / 10;
    const packsToBuy =
      riceIngredient.packSize > 0
        ? Math.ceil(quantity / riceIngredient.packSize)
        : 1;
    sections.push({
      key: "rice",
      label: lang === "en" ? "White rice" : "Nasi putih",
      title:
        lang === "en"
          ? `Rice for ${totalWeeklyPortions} servings`
          : `Beras untuk ${totalWeeklyPortions} porsi`,
      servingsCount: totalWeeklyPortions,
      lines: [
        {
          ingredientId: riceIngredient.id,
          name: riceIngredient.name,
          category: riceIngredient.category,
          unit: riceIngredient.unit,
          quantity,
          packLabel: riceIngredient.packLabel,
          packsToBuy,
          estimatedTotalIdr: packsToBuy * riceIngredient.priceIdr,
          checked: checkedMap.get(riceIngredient.id) ?? false,
        },
      ],
      totalIdr: packsToBuy * riceIngredient.priceIdr,
    });
  }

  return {
    sections,
    totalIdr: sections.reduce((sum, section) => sum + section.totalIdr, 0),
  };
}
