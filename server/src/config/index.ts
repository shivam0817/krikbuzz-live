import { resolve } from "node:path";
import { config } from "dotenv";

config({ path: resolve(process.cwd(), "../.env") });

export const port = Number(process.env.PORT ?? 4000);
export const jwtSecret = process.env.JWT_SECRET;
export const googleAiApiKey = process.env.GOOGLE_AI_API_KEY;
