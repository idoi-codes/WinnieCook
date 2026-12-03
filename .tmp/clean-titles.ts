import { prisma } from "../src/lib/prisma";

function cleanTitle(raw: string): string {
  return raw
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, " ")
    .replace(/\s*#.*$/, "")
    .replace(/\([^)]*(?:\bPR[_\s-]|recook|ketopad)[^)]*\)/gi, " ")
    .replace(/[-–]\s*recook\b.*$/i, " ")
    .replace(/\s*[-–]\s*keto\s*$/i, "")
    .replace(/\.{2,}/g, " ")
    .replace(/\(\s*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s*[-|:,.]\s*$/, "")
    .trim();
}

async function main() {
  const recipes = await prisma.recipe.findMany({ select: { id: true, slug: true, title: true } });
  let changed = 0;
  for (const r of recipes) {
    const next = cleanTitle(r.title);
    if (next && next !== r.title) {
      console.log(`${r.id} | ${r.title}  ->  ${next}`);
      await prisma.recipe.update({ where: { id: r.id }, data: { title: next } });
      changed++;
    }
  }
  console.log("changed", changed);
}
main().finally(() => prisma.$disconnect());
