"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Grid2x2 } from "lucide-react";
import { NAV } from "./nav-items";



const MOBILE = [NAV[0], NAV[1], NAV[2], NAV[6], { href: "/mais", label: "Mais", icon: Grid2x2 }] as const;

function isActive(path: string, href: string) {
  return path === href || path.startsWith(`${href}/`);
}

export function SideNav() {
  const path = usePathname();
  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(path, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
              active ? "bg-brand-50 text-brand-800 dark:bg-brand-900/40 dark:text-brand-100" : "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-graphite-800"
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  const path = usePathname();
  const moreActive = !MOBILE.slice(0, 4).some((i) => isActive(path, i.href));
  return (
    <nav aria-label="Navegação" className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden dark:border-graphite-700 dark:bg-graphite-900/95">
      <ul className="grid grid-cols-5">
        {MOBILE.map(({ href, label, icon: Icon }) => {
          const active = href === "/mais" ? moreActive : isActive(path, href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${active ? "text-brand-700 dark:text-brand-300" : "text-gray-500 dark:text-gray-400"}`}>
                <Icon className="h-5 w-5" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
