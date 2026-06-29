import { FormEvent, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { LockKeyhole, Mail, Sparkles, UserRound } from "lucide-react";
import { ApiError } from "../lib/api";
import { useAuthStore } from "../store/auth";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const navigate = useNavigate();
  const { user, login, register } = useAuthStore();
  const [name, setName] = useState("Dipesh Kunwar");
  const [email, setEmail] = useState("admin@intellmeet.dev");
  const [password, setPassword] = useState("Password123!");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/app" replace />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register({ name, email, password, role: "admin" });
      }
      navigate("/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to continue");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-layout">
      <section className="auth-panel">
        <div className="brand auth-brand">
          <div className="brand-mark">IM</div>
          <div>
            <strong>IntellMeet</strong>
            <span>Enterprise meeting OS</span>
          </div>
        </div>

        <form className="auth-form" onSubmit={onSubmit}>
          <div>
            <span className="eyebrow">
              <Sparkles size={14} />
              {mode === "login" ? "Welcome back" : "Create workspace"}
            </span>
            <h1>{mode === "login" ? "Sign in" : "Start IntellMeet"}</h1>
          </div>

          {mode === "register" && (
            <label className="field">
              <span>Name</span>
              <div className="input-wrap">
                <UserRound size={18} />
                <input value={name} onChange={(event) => setName(event.target.value)} required />
              </div>
            </label>
          )}

          <label className="field">
            <span>Email</span>
            <div className="input-wrap">
              <Mail size={18} />
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
          </label>

          <label className="field">
            <span>Password</span>
            <div className="input-wrap">
              <LockKeyhole size={18} />
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={8}
                required
              />
            </div>
          </label>

          {error && <div className="form-error">{error}</div>}

          <button className="primary-button" type="submit" disabled={loading}>
            <Sparkles size={18} />
            {loading ? "Working..." : mode === "login" ? "Sign in" : "Create account"}
          </button>

          <p className="auth-switch">
            {mode === "login" ? "Need an account?" : "Already have an account?"}{" "}
            <Link to={mode === "login" ? "/register" : "/login"}>
              {mode === "login" ? "Register" : "Sign in"}
            </Link>
          </p>
        </form>
      </section>

      <section className="auth-visual" aria-label="IntellMeet snapshot">
        <div className="signal-board">
          <div className="signal-row">
            <span className="signal live" />
            <strong>Live meeting</strong>
            <span>13 participants</span>
          </div>
          <div className="waveform" aria-hidden="true">
            {Array.from({ length: 18 }).map((_, index) => (
              <span key={index} style={{ height: `${18 + ((index * 17) % 62)}px` }} />
            ))}
          </div>
          <div className="summary-card">
            <span>AI summary</span>
            <p>Launch blockers, owners, and follow-ups are ready for review.</p>
          </div>
          <div className="mini-grid">
            <div>
              <strong>8</strong>
              <span>Action items</span>
            </div>
            <div>
              <strong>42m</strong>
              <span>Saved</span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
