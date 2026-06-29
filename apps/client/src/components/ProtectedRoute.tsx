import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuthStore } from "../store/auth";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { ready, user } = useAuthStore();

  if (!ready) {
    return (
      <main className="boot-screen">
        <div className="boot-mark">IM</div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}
