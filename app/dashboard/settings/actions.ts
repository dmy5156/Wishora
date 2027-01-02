"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "../../../lib/supabase/server";
import { requireUser } from "../../../lib/supabase/account";

export async function updateAccount(
  mode: "profile" | "password",
  previous: string,
  form: FormData,
) {
  const user = await requireUser();
  if (user.id !== form.get("account"))
    return "Your account changed. Reload this page.";
  const db = await createClient("writable");
  try {
    if (mode === "profile") {
      const name = String(form.get("name") ?? "").trim();
      if (!name || name.length > 100 || /[<>]/.test(name))
        return "Enter a valid display name.";
      const { error } = await db
        .from("profiles")
        .update({ display_name: name })
        .eq("id", user.id)
        .select("id")
        .single();
      if (error) return "Profile update failed. Please retry.";
      revalidatePath("/dashboard", "layout");
      return "Display name saved.";
    }
    const current = String(form.get("current") ?? "");
    const password = String(form.get("password") ?? "");
    if (!user.email || !user.email_confirmed_at)
      return "Verify your email before changing your password.";
    if (
      password.length < 8 ||
      password.length > 128 ||
      password === current ||
      password !== form.get("confirm")
    )
      return "Enter matching new passwords of 8–128 characters, different from the current password.";
    const check = await db.auth.signInWithPassword({
      email: user.email,
      password: current,
    });
    if (check.error || check.data.user?.id !== user.id)
      return "Could not verify your current password.";
    const { error } = await db.auth.updateUser({
      password,
      current_password: current,
    });
    return error
      ? "Password update failed. Check password requirements and retry."
      : "Password updated.";
  } catch {
    return "Account service unavailable. Please retry.";
  }
}
