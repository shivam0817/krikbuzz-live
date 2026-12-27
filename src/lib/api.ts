export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
export function authHeaders(): Record<string,string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("krikbuzz_token") : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}
