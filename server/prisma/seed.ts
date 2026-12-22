import { resolve } from "node:path";
import { config } from "dotenv";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/services/auth";

config({ path: resolve(process.cwd(), "../.env") });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
	throw new Error("DATABASE_URL is required to seed the database");
}

const prisma = new PrismaClient({
	adapter: new PrismaPg({ connectionString }),
});

async function main() {
	await prisma.match.upsert({
		where: { id: "demo" },
		update: {},
		create: {
			id: "demo",
			teamA: "Team A",
			teamB: "Team B",
			status: "LIVE",
			currentInnings: 1,
		},
	});

	const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
	const adminPassword = process.env.ADMIN_PASSWORD;
	if (Boolean(adminEmail) !== Boolean(adminPassword)) {
		throw new Error("Set both ADMIN_EMAIL and ADMIN_PASSWORD to provision an admin");
	}
	if (adminEmail && adminPassword) {
		if (adminPassword.length < 16) {
			throw new Error("ADMIN_PASSWORD must contain at least 16 characters");
		}
		const passwordHash = await hashPassword(adminPassword);
		await prisma.user.upsert({
			where: { email: adminEmail },
			update: { name: process.env.ADMIN_NAME ?? "Krikbuzz Admin", role: "ADMIN", passwordHash },
			create: {
				name: process.env.ADMIN_NAME ?? "Krikbuzz Admin",
				email: adminEmail,
				passwordHash,
				role: "ADMIN",
			},
		});
	}
}

main()
	.catch((error: unknown) => {
		console.error(error);
		process.exitCode = 1;
	})
	.finally(async () => {
		await prisma.$disconnect();
	});
