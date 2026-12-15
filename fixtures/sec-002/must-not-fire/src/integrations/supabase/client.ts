import { createClient } from "@supabase/supabase-js";

const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
