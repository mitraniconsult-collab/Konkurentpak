import { PrismaClient } from "@prisma/client";
import { prismaDatabaseUrl } from "./database-url";
const prismaGlobal = globalThis as unknown as { prisma?: PrismaClient };
const datasourceUrl = prismaDatabaseUrl(process.env.DATABASE_URL);
export const prisma = prismaGlobal.prisma ?? new PrismaClient(datasourceUrl ? { datasourceUrl } : undefined);
prismaGlobal.prisma = prisma;
