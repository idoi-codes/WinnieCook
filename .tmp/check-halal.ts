import { prisma } from "../src/lib/prisma";

const BAD = ["babi","pork","bacon","ham","lard","char siu","chorizo","sosis babi","mirin","sake","arak","wine","anggur","beer","bir","rum","kaldu babi","gelatin"];
async function main() {
  const ings = await prisma.ingredient.findMany({ select: { id: true, slug: true, name: true } });
  const badIngs = ings.filter(i => BAD.some(b => i.name.toLowerCase().includes(b) || i.slug.includes(b.replace(/ /g,"-"))));
  console.log("bad ingredients:", badIngs.map(i => i.slug + " | " + i.name));
  const recipes = await prisma.recipe.findMany({ include: { ingredients: { include: { ingredient: true } } } });
  const hits: string[] = [];
  for (const r of recipes) {
    const text = `${r.title} ${r.ingredients.map(ri => ri.ingredient.name).join(" ")}`.toLowerCase();
    const found = BAD.filter(b => text.includes(b));
    if (found.length) hits.push(`${r.id} | ${r.title} | ${found.join(", ")}`);
  }
  console.log("recipes with suspect:", hits.length);
  console.log(hits.slice(0, 40).join("\n"));
  console.log("allergenTags distinct:", [...new Set(recipes.flatMap(r => { try { return JSON.parse(r.allergenTagsJson); } catch { return []; } }))]);
}
main().finally(() => prisma.$disconnect());
