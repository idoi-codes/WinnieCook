import type { NextConfig } from "next";

const prismaClientFiles = ["./node_modules/.prisma/client/**/*"];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingIncludes: {
    "/": prismaClientFiles,
    "/api/**/*": prismaClientFiles,
  },
};

export default nextConfig;
