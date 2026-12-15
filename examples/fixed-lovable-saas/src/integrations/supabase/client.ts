import { createClient } from "@supabase/supabase-js";

// Public values only (project URL and publishable key). Fake placeholders.
const SUPABASE_URL = "https://example-project.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_FAKE_EXAMPLE_ONLY";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
