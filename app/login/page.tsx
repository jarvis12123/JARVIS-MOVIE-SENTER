
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();

      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        });

      if (loginError) {
        setError("Login failed. Check your email and password.");
        return;
      }

      router.replace("/overview");
      router.refresh();
    } catch {
      setError("Unable to connect. Check your Supabase configuration.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <div className="login-logo">J</div>
          <span>J.A.R.V.I.S.</span>
          <small>MOVIE CENTER</small>
        </div>

        <div className="login-heading">
          <div className="eyebrow">SECURE ACCESS / OWNER</div>
          <h1>Welcome back.</h1>
          <p>Sign in to access your private control center.</p>
        </div>

        <form onSubmit={handleLogin} className="login-form">
          <label htmlFor="email">Email address</label>

          <div className="login-input">
            <Mail size={18} />
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <label htmlFor="password">Password</label>

          <div className="login-input">
            <LockKeyhole size={18} />
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="login-submit"
            disabled={loading}
          >
            {loading ? "Authenticating..." : "Sign in securely"}
          </button>
        </form>

        <div className="login-security">
          <ShieldCheck size={17} />
          <span>Protected by Supabase Authentication</span>
        </div>
      </section>
    </main>
  );
}
