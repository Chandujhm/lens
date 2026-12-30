import type { Metadata } from "next";
import { AccountPortal } from "@/components/account-portal";

export const metadata: Metadata = { title: "Your orders", robots: { index: false, follow: false } };

export default function OrdersPage() {
  return <AccountPortal section="orders" />;
}
