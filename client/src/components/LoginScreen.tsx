import { useState } from "react";
import { AlertCircle, Lock, Sparkles } from "lucide-react";

interface LoginScreenProps {
  onLogin: (id: string, password: string) => Promise<void>;
}

export function LoginScreen({ onLogin }: LoginScreenProps) {
  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id.trim() || !password) {
      setError("Please enter both your Login ID and Password.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onLogin(id.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <div className="brand-icon login-brand-icon">
            <Sparkles size={18} />
          </div>
          <h1 className="login-title">AI Creative Agent</h1>
          <p className="login-subtitle">Sign in to access the creative workspace</p>
        </div>

        <form className="login-form" onSubmit={handleSubmit}>
          {error && (
            <div className="inline-error" role="alert">
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          <label className="login-field">
            <span>Login ID</span>
            <input
              type="text"
              value={id}
              onChange={(e) => setId(e.target.value)}
              placeholder="Enter login ID"
              autoComplete="username"
              disabled={submitting}
            />
          </label>

          <label className="login-field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              autoComplete="current-password"
              disabled={submitting}
            />
          </label>

          <button type="submit" className="login-submit-btn" disabled={submitting}>
            <Lock size={15} />
            <span>{submitting ? "Signing in..." : "Sign in"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
