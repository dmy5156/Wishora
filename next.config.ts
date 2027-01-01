import { readSupabaseEnv } from "./lib/supabase/env";
import type { NextConfig } from "next";

readSupabaseEnv();

const config: NextConfig = { devIndicators: false };
export default config;
