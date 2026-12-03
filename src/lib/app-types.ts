import type {
  IngredientDTO,
  PlannerSettingDTO,
  RecipeDTO,
  ShoppingItemDTO,
} from "@/lib/planner";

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

export interface AppStateDTO {
  user: UserDTO;
  settings: PlannerSettingDTO | null;
  mealPlan: {
    id: number;
    title: string;
    blocks: MealPlanBlockDTO[];
    totalWeeklyPortions: number;
  } | null;
  recipes: RecipeDTO[];
  ingredients: IngredientDTO[];
  shopping: {
    items: ShoppingItemDTO[];
    totalPackCostIdr: number;
    totalProportionalCostIdr: number;
    minimumSpendIdr: number;
  };
}

export type TabKey = "home" | "plan" | "shopping" | "recipes" | "profile";
