"use client";
import { useActionState } from "react";
import Link from "next/link";
import { authenticate, type Mode, type Result } from "./actions";

const copy = {
  login: ["Welcome back", "Sign in"],
  register: ["Create your account", "Create account"],
  forgot: ["Forgot your password?", "Send reset link"],
  reset: ["Choose a new password", "Update password"],
  logout: ["", "Sign out"],
};
export function AccountForm({
  mode,
  expired = false,
  template,
}: {
  mode: Mode;
  expired?: boolean;
  template?: string;
}) {
  const [state, submit, pending] = useActionState<Result, FormData>(
    authenticate.bind(null, mode),
    {},
  );
  const [title, label] = copy[mode];
  const query = template ? "?template=" + template : "";
  const login = mode === "login";
  const logout = mode === "logout";
  return (
    <>
      {title && <h1 className="mb-7 text-5xl font-semibold">{title}</h1>}
      {expired && !state.notice && (
        <p role="alert" className="mb-4 text-red-800">
          This link is invalid or expired.{" "}
          {login
            ? "Sign in or request a password reset."
            : "Request another reset link."}
        </p>
      )}
      <form action={submit} className="space-y-5" aria-busy={pending}>
        {template && <input type="hidden" name="template" value={template} />}
        {!logout && mode !== "reset" && (
          <label className="block">
            Email address
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              defaultValue={state.email}
            />
          </label>
        )}
        {!logout && mode !== "forgot" && (
          <label className="block">
            {login ? "Password" : "New password"}
            <input
              type="password"
              name="password"
              required
              minLength={login ? 1 : 8}
              autoComplete={login ? "current-password" : "new-password"}
            />
            {!login && <span className="text-sm">At least 8 characters</span>}
          </label>
        )}
        {state.error && (
          <p role="alert" className="text-red-800">
            {state.error}
          </p>
        )}
        <button
          className="primary w-full disabled:opacity-70"
          disabled={pending}
        >
          {pending ? "Please wait…" : label}
        </button>
      </form>
      <p role="status" className="mt-4">
        {pending ? "Working…" : state.notice}
      </p>
      {!logout && (
        <div className="flex flex-wrap justify-between gap-4 text-sm underline underline-offset-4">
          {(login || mode === "reset") && (
            <Link href="/forgot-password">Forgot password?</Link>
          )}
          {login ? (
            <Link href={"/register" + query}>Create account</Link>
          ) : (
            <Link href={"/login" + query}>Back to sign in</Link>
          )}
        </div>
      )}
    </>
  );
}
