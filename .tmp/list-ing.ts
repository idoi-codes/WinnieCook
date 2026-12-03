import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
async function main() {
  const r = await p.ingredient.findMany({ select: { slug: true, name: true, category: true }, orderBy: { slug: "asc" } });
  const k = process.argv[2] ? new RegExp(process.argv[2], "i") : null;
  for (const x of r) if (!k || k.test(x.slug + " " + x.name)) console.log(x.slug + " | " + x.name + " | " + x.category);
  console.log("TOTAL", r.length);
  await p.$disconnect();
}
main();
