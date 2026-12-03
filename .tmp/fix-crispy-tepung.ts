import { PrismaClient } from "@prisma/client";

const SLUG = "nusantara-crispy-chicken-honey-spicy-ayam-goreng-madu-pedes-garin";

async function main() {
  const prisma = new PrismaClient();
  const recipe = await prisma.recipe.findUnique({ where: { slug: SLUG }, select: { id: true } });
  if (!recipe) throw new Error(`recipe not found: ${SLUG}`);
  const ing = await prisma.ingredient.findUnique({ where: { slug: "tepung-bumbu" }, select: { id: true } });
  if (!ing) throw new Error("tepung-bumbu missing");
  await prisma.recipeIngredient.upsert({
    where: { recipeId_ingredientId: { recipeId: recipe.id, ingredientId: ing.id } },
    update: { quantity: 52.5, unitNote: "3-4 sendok makan tepung goreng ayam serbaguna" },
    create: { recipeId: recipe.id, ingredientId: ing.id, quantity: 52.5, unitNote: "3-4 sendok makan tepung goreng ayam serbaguna" },
  });
  console.log("ok");
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
