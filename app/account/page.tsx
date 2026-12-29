import AccountClient from "./AccountClient";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Your account | NerpuCode", robots: { index: false, follow: false } };

export default function AccountPage() {
  return <AccountClient />;
}
