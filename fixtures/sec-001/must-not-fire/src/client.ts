import { createClient } from "@supabase/supabase-js";

// Public values: the anon JWT and the publishable key are meant for the browser.
const anon = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicmVmIjoiZmFrZXByb2plY3RyZWYiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjoyMDAwMDAwMDAwfQ.FAKESIGNATUREFAKESIGNATUREFAKESIGNATURE";
export const supabase = createClient("https://fakeprojectref.supabase.co", anon);
export const publishable = "sb_publishable_XXXXXXXXXXXXXXXXXXXXXXXX";
export const testKey = "sk_test_XXXXXXXXXXXXXXXXXXXXXXXX";
export const placeholder = "sk_live_YOUR_STRIPE_SECRET_KEY_HERE";
