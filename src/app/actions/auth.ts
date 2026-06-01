"use server";

import { signOut } from "@/infrastructure/auth";

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}
