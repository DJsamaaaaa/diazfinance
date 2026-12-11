import type { Timestamp } from "firebase-admin/firestore";

export function iso(value: unknown): string {
  if (value && typeof (value as Timestamp).toDate === "function") {
    return (value as Timestamp).toDate().toISOString();
  }
  return new Date(0).toISOString();
}
