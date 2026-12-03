import { prisma } from "../src/lib/prisma";
import { estimatePlanSpendIdr } from "../src/lib/server-data";
async function main() {
  const user = await prisma.user.findFirst({ where: { username: "winnie" } }) ?? await prisma.user.findFirst();
  console.log(await estimatePlanSpendIdr(user!.id));
}
main().finally(() => prisma.$disconnect());
