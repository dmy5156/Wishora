import { z } from "zod";

// Shared by upload reservations and the dashboard. Reading the quota does
// not require access to the bucket credentials.
export const quotaBytes = z.coerce
  .number()
  .int()
  .positive()
  .default(100 * 1024 * 1024);
