import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const total = await prisma.recipe.count();
  console.log("total resep", total);
  const rows = await prisma.recipe.findMany({
    where: { slug: { startsWith: "mealdb-" } },
    include: { ingredients: { include: { ingredient: true } } },
  });
  console.log("impor", rows.length);
  for (const r of rows) {
    let cost = 0;
    const flagged: string[] = [];
    for (const it of r.ingredients) {
      const packs = it.quantity / it.ingredient.packSize;
      cost += packs * it.ingredient.priceIdr;
      if (packs > 6 || it.quantity <= 0) {
        flagged.push(
          `${it.ingredient.name}=${it.quantity}${it.ingredient.unit} (${packs.toFixed(1)} pack)`
        );
      }
    }
    console.log(
      `${Math.round(cost / r.baseServings)
        .toString()
        .padStart(6)} | ${r.title} | ${r.cuisine} | bahan ${r.ingredients.length}${
        flagged.length ? ` | FLAG ${flagged.join("; ")}` : ""
      }`
    );
  }
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
