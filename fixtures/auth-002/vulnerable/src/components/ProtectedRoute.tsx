import { Navigate } from "react-router-dom";

export function ProtectedRoute({ children }: { children: JSX.Element }) {
  const allowed = localStorage.getItem("isAdmin") === "true";
  return allowed ? children : <Navigate to="/login" />;
}
