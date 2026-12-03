import { PrismaClient } from "@prisma/client";

async function main() {
  const prisma = new PrismaClient();
  const recipe = await prisma.recipe.findUnique({
    where: { slug: "nusantara-machboos-al-laham-nasi-kebuli-kambing-khas-kuwait" },
    select: { id: true },
  });
  const ing = await prisma.ingredient.findUnique({ where: { slug: "saffron" }, select: { id: true } });
  if (!recipe || !ing) throw new Error("row missing");
  await prisma.recipeIngredient.update({
    where: { recipeId_ingredientId: { recipeId: recipe.id, ingredientId: ing.id } },
    data: { quantity: 0.1, unitNote: "2 lembar safron (bisa di skip)" },
  });
  console.log("ok");
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
