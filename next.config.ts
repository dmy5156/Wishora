import { readSupabaseEnv } from "./lib/supabase/env";
import type { NextConfig } from "next";

readSupabaseEnv();

const config: NextConfig = {
  devIndicators: false,
  images: { unoptimized: true },
};
export default config;
