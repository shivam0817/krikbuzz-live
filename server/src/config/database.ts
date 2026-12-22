import { resolve } from "node:path";
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

config({ path: resolve(process.cwd(), "../.env") });

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
	throw new Error("DATABASE_URL must be configured before starting the API");
}

const globalForPrisma = globalThis as typeof globalThis & {
	prisma?: PrismaClient;
};

export const prisma = globalForPrisma.prisma ?? new PrismaClient({
	adapter: new PrismaPg({ connectionString: databaseUrl }),
});

if (process.env.NODE_ENV !== "production") {
	globalForPrisma.prisma = prisma;
}