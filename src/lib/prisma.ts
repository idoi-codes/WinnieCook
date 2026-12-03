import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";
import ws from "ws";

neonConfig.webSocketConstructor = ws;

function resolveConnectionString(): string {
  let url = (process.env.DATABASE_URL ?? "").trim();
  if (/^DATABASE_URL\s*=/.test(url)) url = url.replace(/^DATABASE_URL\s*=\s*/, "");
  url = url.replace(/^["']|["']$/g, "").trim();
  if (!url) throw new Error("DATABASE_URL is not set");
  return url;
}

const connectionString = resolveConnectionString();
const adapter = new PrismaNeon({ connectionString });

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
