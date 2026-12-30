"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, MapPin, PackageCheck, ShieldCheck, UserRound } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

type AccountUser = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  role: string;
};

export function AccountDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<AccountUser | null>(null);
  const [status, setStatus] = useState("Loading your account…");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) throw new Error(readError(result));
        return result as { session: { user: AccountUser } | null };
      })
      .then((result) => {
        if (!active) return;
        if (!result.session) {
          router.replace("/account/login");
          return;
        }
        setUser(result.session.user);
        setStatus("");
      })
      .catch((requestError: unknown) => {
        if (active) setStatus(requestError instanceof Error ? requestError.message : "Account service could not be reached.");
      });
    return () => { active = false; };
  }, [router]);

  async function signOut() {
    setPending(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      const result: unknown = await response.json();
      if (!response.ok) throw new Error(readError(result));
      router.replace("/");
    } catch (requestError) {
      setStatus(requestError instanceof Error ? requestError.message : "Sign out could not be completed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="account-page page-shell">
      <Link href="/" aria-label="Siri Glasses home"><BrandMark /></Link>
      <div className="account-heading"><div><span className="eyebrow">YOUR SIRI ACCOUNT</span><h1>{user ? `Hello${user.name ? `, ${user.name}` : ""}.` : "Your account"}</h1><p>Keep your eyewear details and orders together.</p></div>{user && <button className="button button--outline" disabled={pending} onClick={signOut} type="button"><LogOut size={15} /> Sign out</button>}</div>
      {status && <p className="account-status" role="status">{status}</p>}
      {user && (
        <>
          <section className="account-profile">
            <span className="account-profile__icon"><UserRound size={21} /></span>
            <div><b>{user.name || "Siri customer"}</b><span>{user.email}</span>{user.phone && <span>{user.phone}</span>}</div>
            {user.role === "ADMIN" && <Link className="account-admin-link" href="/admin"><ShieldCheck size={15} /> Admin</Link>}
          </section>
          <div className="account-shortcuts">
            <Link href="/account/orders"><PackageCheck size={19} /><b>Your orders</b><span>Track deliveries and start a return</span></Link>
            <Link href="/account/addresses"><MapPin size={19} /><b>Saved addresses</b><span>Manage where Siri can find you</span></Link>
            <Link href="/account/prescriptions"><ShieldCheck size={19} /><b>Prescriptions</b><span>Private files and saved vision details</span></Link>
          </div>
          <p className="account-status">Your account is stored in PostgreSQL. Order and prescription workflows become available after the store database and private file storage are configured.</p>
        </>
      )}
    </main>
  );
}

function readError(result: unknown) {
  if (result && typeof result === "object" && "error" in result && typeof result.error === "string") {
    return result.error;
  }
  return "The account request could not be completed.";
}
