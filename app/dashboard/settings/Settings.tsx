"use client";
import { useActionState } from "react";
import { updateAccount } from "./actions";
export function Settings({ account, name }: { account: string; name: string }) {
  const [profile, save, saving] = useActionState(
    updateAccount.bind(null, "profile"),
    "",
  );
  const [result, change, pending] = useActionState(
    updateAccount.bind(null, "password"),
    "",
  );
  return (
    <div className="account-fields grid gap-5 md:grid-cols-2 items-start">
      <form action={save} className="account-box">
        <h2>Profile</h2>
        <input name="account" type="hidden" value={account} />
        <label>
          Display name
          <input
            name="name"
            required
            maxLength={100}
            defaultValue={name}
            autoComplete="name"
          />
        </label>
        <button disabled={saving} className="primary">
          {saving ? "Saving…" : "Save name"}
        </button>
        <p role="status">{profile}</p>
      </form>
      <form action={change} className="account-box">
        <h2>Change password</h2>
        <input name="account" type="hidden" value={account} />
        <label>
          Current password
          <input
            name="current"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        <label>
          New password
          <input
            name="password"
            type="password"
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            required
          />
        </label>
        <label>
          Confirm password
          <input
            name="confirm"
            type="password"
            minLength={8}
            maxLength={128}
            autoComplete="new-password"
            required
          />
        </label>
        <button disabled={pending} className="primary">
          {pending ? "Updating…" : "Update password"}
        </button>
        <p role="status">{result}</p>
      </form>
    </div>
  );
}
