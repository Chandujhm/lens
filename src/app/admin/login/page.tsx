import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Administrator sign in",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return <AuthForm expectedRole="ADMIN" mode="login" returnTo="/admin" />;
}
