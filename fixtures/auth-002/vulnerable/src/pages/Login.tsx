import { useState } from "react";
import { useNavigate } from "react-router-dom";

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
  return <button onClick={submit}>Sign in</button>;
}
