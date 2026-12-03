import { prisma } from "../src/lib/prisma";

const TERMS = [
  "babi",
  "pork",
  "bacon",
  "ham",
  "lard",
  "char siu",
  "chorizo",
  "pepperoni",
  "prosciutto",
  "kaldu babi",
  "minyak babi",
  "sosis babi",
  "gelatin babi",
  "mirin",
  "sake",
  "arak",
  "wine",
  "anggur merah",
  "beer",
];

function matches(text: string): string[] {
  const haystack = ` ${text.toLowerCase()} `;
  return TERMS.filter((term) => {
    const phrase = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z])${phrase}([^a-z]|$)`).test(haystack);
  });
}

async function main() {
  const recipes = await prisma.recipe.findMany({
    select: {
      id: true,
      title: true,
      isNonHalal: true,
      ingredients: { select: { ingredient: { select: { name: true } } } },
    },
  });

  let changed = 0;
  for (const r of recipes) {
    const text = `${r.title} ${r.ingredients.map((i) => i.ingredient.name).join(" ")}`;
    const hits = matches(text);
    const next = hits.length > 0;
    if (next !== r.isNonHalal) {
      await prisma.recipe.update({
        where: { id: r.id },
        data: { isNonHalal: next },
      });
      changed++;
    }
    if (next) console.log(`NON-HALAL #${r.id} ${r.title} -> ${hits.join(", ")}`);
  }

  const total = await prisma.recipe.count();
  const nonHalal = await prisma.recipe.count({ where: { isNonHalal: true } });
  console.log(`\nupdated=${changed} total=${total} nonHalal=${nonHalal}`);
}

main().finally(() => prisma.$disconnect());
