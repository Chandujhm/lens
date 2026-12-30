"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

type AuthFormProps = { mode: "login" | "register"; returnTo?: string; expectedRole?: "ADMIN" };

export function AuthForm({ mode, returnTo = "/account", expectedRole }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, password, adminOnly: expectedRole === "ADMIN" }),
      });
      const result: unknown = await response.json();
      const payload = result && typeof result === "object"
        ? result as { error?: string; user?: { role?: string } }
        : {};
      if (!response.ok) {
        setError(payload.error ?? "We couldn’t complete that request.");
        return;
      }
      if (expectedRole && payload.user?.role !== expectedRole) {
        setError("This account does not have administrator access.");
        return;
      }
      router.replace(returnTo);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "The account service could not be reached.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link href="/" aria-label="Siri Glasses home"><BrandMark /></Link>
        <span className="eyebrow">{isRegister ? "A LITTLE MORE CLARITY" : expectedRole ? "SIRI GLASSES ADMIN" : "WELCOME BACK"}</span>
        <h1>{isRegister ? "Create your account" : expectedRole ? "Admin sign in" : "Sign in to Siri"}</h1>
        <p>{isRegister ? "Save your favorites and keep your orders close." : expectedRole ? "Use the administrator credentials configured in the server environment and seeded into the database." : "Your saved frames and orders are waiting."}</p>
        <form onSubmit={submit}>
          {isRegister && (
            <label>Name<input autoComplete="name" maxLength={80} minLength={2} onChange={(event) => setName(event.target.value)} required value={name} /></label>
          )}
          <label>Email<input autoComplete="email" maxLength={254} onChange={(event) => setEmail(event.target.value)} required type="email" value={email} /></label>
          {isRegister && (
            <label>Phone (optional)<input autoComplete="tel" onChange={(event) => setPhone(event.target.value)} pattern="^\+?[1-9]\d{9,14}$" title="Enter a valid phone number with country code if needed." value={phone} /></label>
          )}
          <label>Password
            <span className="auth-password-field">
              <input autoComplete={isRegister ? "new-password" : "current-password"} maxLength={128} minLength={isRegister ? 12 : 1} onChange={(event) => setPassword(event.target.value)} required type={passwordVisible ? "text" : "password"} value={password} />
              <button aria-label={passwordVisible ? "Hide password" : "Show password"} onClick={() => setPasswordVisible((visible) => !visible)} type="button">{passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </span>
          </label>
          {isRegister && <small className="auth-form-note">Use at least 12 characters. Passwords are stored as salted scrypt hashes.</small>}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button--primary button--full" disabled={pending} type="submit">{pending ? "Please wait…" : isRegister ? "Create account" : "Sign in"} <ArrowRight size={16} /></button>
        </form>
        <p className="auth-card__switch">{expectedRole ? "Customer account?" : isRegister ? "Already have an account?" : "New to Siri Glasses?"} <Link href={expectedRole ? "/account/login" : isRegister ? "/account/login" : "/account/register"}>{expectedRole ? "Customer sign in" : isRegister ? "Sign in" : "Create account"}</Link></p>
        {!expectedRole && <p className="auth-admin-link"><Link href="/admin/login">Store administrator sign in</Link></p>}
        <small className="auth-card__privacy">Your credentials are sent only to this Siri Glasses server over the same-origin connection. No social login or email verification provider is configured.</small>
      </section>
    </main>
  );
}
