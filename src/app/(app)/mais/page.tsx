import Link from "next/link";
import type { Metadata } from "next";
import { SignOutButton } from "@/components/sign-out-button";
import { NAV } from "@/components/nav-items";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Mais" };

export default function MorePage() {
  return (
    <>
      <PageHeader title="Mais" />
      <ul className="card grid grid-cols-2 gap-2 sm:grid-cols-3">
        {NAV.map(({ href, label, icon: Icon }) => (
          <li key={href}><Link href={href} className="flex flex-col items-center gap-2 rounded-xl p-4 text-sm font-medium hover:bg-gray-50 dark:hover:bg-graphite-800"><Icon className="h-6 w-6 text-brand-700 dark:text-brand-300" aria-hidden />{label}</Link></li>
        ))}
      </ul>
      <div className="mt-4"><SignOutButton className="btn-secondary w-full" /></div>
    </>
  );
}
