/**
 * Creates the first Administrator (and a linked family-member profile).
 * Works against the emulators or a real project, depending on env vars.
 *
 *   npm run seed:admin
 *
 * Run it with `--conditions=react-server` (the npm script does) so the
 * `server-only` guard in shared modules is a no-op outside Next.js.
 */
import { loadEnvConfig } from "@next/env";
import { z } from "zod";

loadEnvConfig(process.cwd());

async function main() {
  const { adminDb } = await import("@/lib/firebase/admin");
  const { env } = await import("@/lib/env");
  const { createAccount } = await import("@/lib/data/accounts");
  const { createFamilyMember } = await import("@/lib/data/family-members");
  const { createAccountSchema } = await import("@/lib/validation/schemas");

  const input = createAccountSchema.safeParse({
    fullName: process.env.ADMIN_NAME,
    username: process.env.ADMIN_USERNAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    role: "admin",
    status: "active",
  });
  if (!input.success) {
    console.error("Invalid ADMIN_* environment variables:");
    console.error(z.prettifyError(input.error));
    process.exit(1);
  }
  if (!input.data.password) {
    console.error("ADMIN_PASSWORD is required (at least 10 characters, with a letter and a number).");
    process.exit(1);
  }

  const existing = await adminDb()
    .collection("users")
    .where("familyId", "==", env.familyId)
    .where("role", "==", "admin")
    .limit(1)
    .get();
  if (!existing.empty) {
    console.log("An administrator already exists — nothing to do.");
    return;
  }

  const system = { uid: "system", fullName: "System setup" };
  const familyMemberId = await createFamilyMember(system, {
    fullName: input.data.fullName,
    relationship: "Head of household",
    phone: "",
    email: input.data.email,
    status: "active",
  });
  // The seeding operator chose this password themselves, so no forced change.
  await createAccount(
    system,
    { ...input.data, familyMemberId },
    { mustChangePassword: false },
  );

  await adminDb()
    .collection("financialSettings")
    .doc(env.familyId)
    .set(
      {
        familyId: env.familyId,
        currency: "PHP",
        openingBalanceCentavos: 0,
        openingBalanceDate: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      { merge: true },
    );

  console.log(`Administrator "${input.data.username}" created. You can sign in now.`);
}

main().catch((err) => {
  console.error("Seeding failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
