import { useState } from "react";
import { useNavigate } from "react-router-dom";

// AUTH-002: credentials compared in the browser (FAKE password).
export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const submit = () => {
    if (username === "admin" && password === "letmein2024") {
      localStorage.setItem("isAuthenticated", "true");
      navigate("/admin");
    }
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <input value={username} onChange={(e) => setUsername(e.target.value)} />
      <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button type="submit">Sign in</button>
    </form>
  );
}
