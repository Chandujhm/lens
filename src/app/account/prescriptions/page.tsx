import type { Metadata } from "next";
import { AccountPortal } from "@/components/account-portal";

export const metadata: Metadata = { title: "Prescriptions", robots: { index: false, follow: false } };

export default function PrescriptionsPage() {
  return <AccountPortal section="prescriptions" />;
}
