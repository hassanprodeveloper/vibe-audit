import { createClient } from "@supabase/supabase-js";

export const adminSecret = "sb_secret_XXXXXXXXXXXXXXXXXXXXXXXX";
export const admin = createClient("https://fakeprojectref.supabase.co", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicmVmIjoiZmFrZXByb2plY3RyZWYiLCJyb2xlIjoic2VydmljZV9yb2xlIiwiaWF0IjoxNzAwMDAwMDAwLCJleHAiOjIwMDAwMDAwMDB9.FAKESIGNATUREFAKESIGNATUREFAKESIGNATURE");
