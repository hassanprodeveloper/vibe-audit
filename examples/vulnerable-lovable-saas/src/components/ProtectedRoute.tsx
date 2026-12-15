import { Navigate } from "react-router-dom";

// AUTH-002: the "auth" decision is a localStorage flag the user controls.
export function ProtectedRoute({ children }: { children: JSX.Element }) {
  const allowed = localStorage.getItem("isAdmin") === "true";
  return allowed ? children : <Navigate to="/login" />;
}
