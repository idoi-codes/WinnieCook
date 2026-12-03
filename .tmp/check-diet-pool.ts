import { prisma } from "../src/lib/prisma";
async function main() {
  const setting = await prisma.plannerSetting.findFirst();
  console.log("diet", setting?.dietType, "scope", setting?.countryScope, "pref", setting?.eatingPreference);
  const recipes = await prisma.recipe.findMany({ select: { title: true, proteinType: true, dietTagsJson: true, eatingStylesJson: true, cuisine: true, isPublished: true } });
  const dietMatch = recipes.filter(r => r.dietTagsJson.includes(setting!.dietType));
  console.log("diet match", dietMatch.length);
  console.log(dietMatch.slice(0,15).map(r => r.title + " | " + r.proteinType));
}
main().finally(() => prisma.$disconnect());
