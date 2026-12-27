import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const match = await prisma.match.upsert({
    where: { id: "demo" },
    update: { status: "LIVE" },
    create: {
      id: "demo",
      name: "International Live Demo",
      teamA: "India",
      teamB: "Australia",
      currentOver: 1,
    },
  });
  await prisma.innings.upsert({
    where: { matchId_innings: { matchId: match.id, innings: 1 } },
    update: {},
    create: { matchId: match.id, innings: 1, battingTeam: "India" },
  });
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
    await prisma.user.upsert({
      where: { email: process.env.ADMIN_EMAIL.toLowerCase() },
      update: { role: "ADMIN", passwordHash, name: process.env.ADMIN_NAME || "Admin" },
      create: { name: process.env.ADMIN_NAME || "Admin", email: process.env.ADMIN_EMAIL.toLowerCase(), passwordHash, role: "ADMIN" },
    });
  }
  console.log("Demo match and optional admin seeded");
}

main().finally(() => prisma.$disconnect());
