"use server";
import { selection } from "../../lib/supabase/selection";
import { redirect } from "next/navigation";
import { z } from "zod";
import { readSupabaseEnv } from "../../lib/supabase/env";
import { createClient } from "../../lib/supabase/server";
import { callbackUrl } from "../../lib/supabase/account";

export type Mode = "login" | "register" | "forgot" | "reset" | "logout";
export type Result = { error?: string; notice?: string; email?: string };

export async function authenticate(
  mode: Mode,
  _previous: Result,
  form: FormData,
): Promise<Result> {
  const unavailable = {
    error:
      "Account services are unavailable. Please try again later or continue in Studio.",
  };
  if (!readSupabaseEnv()) return unavailable;
  const { auth } = await createClient("writable");
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const failed = {
    error: "We couldn’t complete that request. Please try again.",
  };
  const template = selection(form.get("template"));
  let destination = template ? "/templates/" + template : "/dashboard";
  try {
    if (mode === "logout") {
      const { error } = await auth.signOut({ scope: "local" });
      if (error) return failed;
      destination = "/login";
    } else {
      if (mode !== "reset" && !z.email().safeParse(email).success)
        return { error: "Enter a valid email address." };
      if (
        mode !== "forgot" &&
        (!password || (mode !== "login" && password.length < 8))
      )
        return {
          email,
          error:
            "Enter a valid password. New passwords need at least 8 characters.",
        };
      switch (mode) {
        case "login": {
          const { error } = await auth.signInWithPassword({ email, password });
          if (error)
            return {
              email,
              error:
                error.code === "email_not_confirmed"
                  ? "Verify your email before signing in."
                  : "Sign-in failed. Check your email and password and try again.",
            };
          break;
        }
        case "register": {
          const emailRedirectTo = callbackUrl(false);
          if (!emailRedirectTo) return unavailable;
          const { data, error } = await auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo:
                emailRedirectTo + (template ? "?template=" + template : ""),
            },
          });
          if (error)
            return {
              email,
              error:
                error.code === "weak_password"
                  ? "Choose a stronger password with a mix of letters, numbers and symbols."
                  : "Registration failed. Try again or sign in if you already have an account.",
            };
          if (!data.session)
            return {
              notice:
                "Check your inbox for a verification link. Open it in this browser to finish registration.",
            };
          break;
        }
        case "forgot": {
          const redirectTo = callbackUrl(true);
          if (!redirectTo) return unavailable;
          const { error } = await auth.resetPasswordForEmail(email, {
            redirectTo,
          });
          if (error) return failed;
          return {
            notice:
              "If an account exists, open the reset link in this browser to choose a new password.",
          };
        }
        case "reset": {
          const { data, error } = await auth.getUser();
          if (error || !data.user)
            return {
              error: "Your session expired. Request another reset link.",
            };
          const update = await auth.updateUser({ password });
          if (update.error)
            return {
              error:
                "Couldn’t update your password. Choose a different, stronger password or request a new link.",
            };
          destination = "/dashboard?updated=1";
          break;
        }
        default:
          return failed;
      }
    }
  } catch {
    return failed;
  }
  redirect(destination);
}
