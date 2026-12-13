import { adminDb } from "@/lib/firebase/admin";

/** Gives the current test family an opening balance (₱1,000,000), so spending tests have money. */
export async function fundTestFamily(centavos = 100_000_000): Promise<void> {
  await adminDb().collection("financialSettings").doc(process.env.FAMILY_ID!).set({
    familyId: process.env.FAMILY_ID,
    currency: "PHP",
    openingBalanceCentavos: centavos,
    openingBalanceDate: null,
  });
}
