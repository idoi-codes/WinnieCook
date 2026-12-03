import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const rows = await prisma.recipe.findMany({
    include: { ingredients: { include: { ingredient: true } } },
  });
  const scored: { slug: string; title: string; cost: number; flags: string[] }[] = [];
  for (const r of rows) {
    let cost = 0;
    const flags: string[] = [];
    for (const it of r.ingredients) {
      const packs = it.quantity / it.ingredient.packSize;
      cost += packs * it.ingredient.priceIdr;
      if (packs > 8) {
        flags.push(`${it.ingredient.name}=${it.quantity}${it.ingredient.unit} (${packs.toFixed(1)} pack)`);
      }
    }
    scored.push({ slug: r.slug, title: r.title, cost: cost / r.baseServings, flags });
  }
  scored.sort((a, b) => b.cost - a.cost);
  console.log("Top 10 biaya/porsi:");
  for (const s of scored.slice(0, 10)) {
    console.log(Math.round(s.cost).toString().padStart(7), "|", s.slug, "|", s.title.slice(0, 40));
  }
  const flagged = scored.filter((s) => s.flags.length);
  console.log(`\nPack > 8: ${flagged.length} resep`);
  for (const s of flagged.slice(0, 15)) {
    console.log(`${s.slug} | ${s.flags.join("; ")}`);
  }
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
