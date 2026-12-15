import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export default function Login() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const mismatch = password !== confirmPassword;
  const submit = async () => {
    await supabase.auth.signInWithPassword({ email: "a@example.com", password });
    localStorage.setItem("theme", "dark");
  };
  return <input type="password" disabled={mismatch} onBlur={submit} />;
}
