import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Profile { id: string; credits: number; plan: string }

export function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const res = await supabase.from("profiles").select("*").eq("id", data.user.id).single();
      setProfile(res.data as Profile);
    });
  }, []);
  return { profile };
}
