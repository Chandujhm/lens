import { Suspense } from "react";
import { AuthForm } from "@/components/auth-form";

async function LoginContent({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  const requestedPath = Array.isArray(next) ? next[0] : next;
  const returnTo = getSafeReturnPath(requestedPath);
  return <AuthForm mode="login" returnTo={returnTo} />;
}

export default function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  return <Suspense fallback={<AuthForm mode="login" />}><LoginContent searchParams={searchParams} /></Suspense>;
}

function getSafeReturnPath(value: string | undefined) {
  if (!value) return "/account";
  try {
    const target = new URL(value, "https://siri-glasses.invalid");
    if (target.origin !== "https://siri-glasses.invalid") return "/account";
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return "/account";
  }
}
