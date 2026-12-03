import { PrismaClient } from "@prisma/client";

async function main() {
  const prisma = new PrismaClient();
  const slug = process.argv[2];
  const r = await prisma.recipe.findUnique({
    where: { slug },
    include: { ingredients: { include: { ingredient: true } } },
  });
  if (!r) {
    console.log("not found");
  } else {
    console.log(r.title, "base", r.baseServings, "cuisine", r.cuisine);
    for (const i of r.ingredients) {
      console.log(i.ingredient.name, i.quantity, i.ingredient.unit, "|", i.unitNote);
    }
  }
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
