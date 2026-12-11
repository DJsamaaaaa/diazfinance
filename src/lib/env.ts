// Server-side configuration. Nothing here is ever sent to the browser.

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}

export const env = {
  get projectId() {
    return required("FIREBASE_PROJECT_ID");
  },
  get clientEmail() {
    return process.env.FIREBASE_CLIENT_EMAIL ?? "";
  },
  get privateKey() {
    // Env files / hosts store the key with literal "\n" sequences.
    return (process.env.FIREBASE_PRIVATE_KEY ?? "").replace(/\\n/g, "\n");
  },
  get webApiKey() {
    return required("FIREBASE_WEB_API_KEY");
  },
  get authEmulatorHost() {
    return process.env.FIREBASE_AUTH_EMULATOR_HOST ?? "";
  },
  get familyId() {
    return process.env.FAMILY_ID || "main";
  },
  get sessionDays() {
    const n = Number(process.env.SESSION_MAX_DAYS ?? 5);
    // Firebase session cookies may live 5 minutes to 14 days.
    return Number.isFinite(n) && n >= 1 && n <= 14 ? Math.floor(n) : 5;
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
};
