import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

// AUTH-002 fix: credentials are verified by Supabase Auth, never compared in the browser.
export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const submit = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error) navigate("/");
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <input value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit">Sign in</button>
    </form>
  );
}
