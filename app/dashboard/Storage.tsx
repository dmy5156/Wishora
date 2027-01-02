import { accountData } from "../../lib/supabase/dashboard";
import { bytes } from "../../lib/media/bytes";
export async function Storage() {
  const { storage } = await accountData();
  if (!storage)
    return (
      <p role="alert">
        Storage unavailable. <a href="">Retry</a>
      </p>
    );
  const { quota, used, pending } = storage;
  return (
    <section aria-label="Storage quota" className="account-box">
      <b>Media storage</b>
      <p>
        {bytes(used)} of {bytes(quota)} used
        {pending > 0 && " · " + bytes(pending) + " reserved"}
      </p>
      <progress
        className="w-full accent-[#315749]"
        aria-label="Storage including pending uploads"
        max={quota || 1}
        value={Math.min(used + pending, quota || 1)}
      />
    </section>
  );
}
