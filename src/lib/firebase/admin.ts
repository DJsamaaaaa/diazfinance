import "server-only";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { env } from "@/lib/env";

function getAdminApp(): App {
  const existing = getApps()[0];
  if (existing) return existing;

  const usingEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST || env.authEmulatorHost);
  if (usingEmulator || !env.clientEmail) {
    // Emulators need no credentials.
    return initializeApp({ projectId: env.projectId });
  }
  return initializeApp({
    credential: cert({
      projectId: env.projectId,
      clientEmail: env.clientEmail,
      privateKey: env.privateKey,
    }),
    projectId: env.projectId,
  });
}

export const adminAuth = () => getAuth(getAdminApp());
export const adminDb = () => {
  const db = getFirestore(getAdminApp());
  return db;
};
