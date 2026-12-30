import type { Metadata } from "next";
import { AccountPortal } from "@/components/account-portal";

export const metadata: Metadata = { title: "Saved addresses", robots: { index: false, follow: false } };

export default function AddressesPage() {
  return <AccountPortal section="addresses" />;
}
