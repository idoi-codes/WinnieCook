import type {
  IngredientDTO,
  PlannerSettingDTO,
  RecipeDTO,
} from "@/lib/planner";
import type {
  WeeklyShoppingLine,
  WeeklyShoppingSection,
} from "@/lib/weekly-shopping";

export interface UserDTO {
  id: number;
  username: string;
  displayName: string;
  role: string;
}

export interface MealPlanBlockDTO {
  id: number;
  blockOrder: number;
  label: string;
  daysCount: number;
  servingsCount: number;
  notes: string | null;
  recipeId: number;
  recipe: RecipeDTO;
  estimatedBlockCostIdr: number;
  estimatedPerServingIdr: number;
}

export interface PantryItemDTO {
  ingredientId: number;
  status: "HAVE" | "NEED";
  updatedAt: string;
}

export interface ShoppingRunDTO {
  id: number;
  completedAt: string;
  totalIdr: number;
  itemCount: number;
}

export interface AppStateDTO {
  user: UserDTO;
  settings: PlannerSettingDTO | null;
  mealPlan: {
    id: number;
    title: string;
    updatedAt: string;
    blocks: MealPlanBlockDTO[];
    totalWeeklyPortions: number;
  } | null;
  recipes: RecipeDTO[];
  ingredients: IngredientDTO[];
  pantry: {
    items: PantryItemDTO[];
    updatedAt: string | null;
    lastRun: ShoppingRunDTO | null;
  };
  shopping: {
    sections: WeeklyShoppingSection[];
    haveLines: WeeklyShoppingLine[];
    totalPackCostIdr: number;
    totalProportionalCostIdr: number;
    minimumSpendIdr: number;
    essentialTotalIdr: number;
    recipeTotalIdr: number;
  };
}

export type TabKey = "home" | "plan" | "shopping" | "recipes" | "profile";
