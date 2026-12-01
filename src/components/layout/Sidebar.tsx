"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/format";
import {
  IconCalendar,
  IconChart,
  IconChat,
  IconClock,
  IconDashboard,
  IconPosts,
  IconSettings,
  IconSparkles,
} from "@/components/icons";
import type { SkinId } from "@/types";

const NAV = [
  { href: "/dashboard", label: "Panel", icon: IconDashboard },
  { href: "/posts", label: "Publicaciones", icon: IconPosts },
  { href: "/inbox", label: "Inbox", icon: IconChat },
  { href: "/automations", label: "Automatizar", icon: IconSparkles },
  { href: "/calendar", label: "Calendario", icon: IconCalendar },
  { href: "/insights", label: "KPIs", icon: IconChart },
  { href: "/schedule", label: "Horarios", icon: IconClock },
];

export function Sidebar({
  brandName,
  brandTagline,
  slogan,
  logoMark,
  logoLockup,
  wordmark,
  skinId,
}: {
  brandName: string;
  brandTagline: string;
  slogan?: string;
  logoMark: string;
  logoLockup?: string;
  wordmark?: string;
  skinId: SkinId;
}) {
  const pathname = usePathname();
  const isTribuu = skinId === "tribuu";
  const isEcloud = skinId === "ecloud";
  const brandedHeader = isTribuu || isEcloud;
  const titleParts = brandName.split(/\s+/);
  const primary = titleParts.slice(0, Math.max(1, titleParts.length - 1)).join(" ") || brandName;
  const secondary = titleParts.length > 1 ? titleParts[titleParts.length - 1] : brandTagline;

  return (
    <aside className="hidden w-64 shrink-0 lg:block">
      <div
        className={cn(
          "neu-raised sticky top-6 flex h-[calc(100vh-3rem)] flex-col overflow-hidden",
          brandedHeader ? "p-0" : "p-5",
        )}
      >
        {isTribuu ? (
          <Link
            href="/dashboard"
            className="relative mb-4 block overflow-hidden bg-[var(--warning)] px-5 pb-4 pt-5"
          >
            <span
              aria-hidden
              className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-white/25"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute -bottom-10 left-8 h-20 w-20 rounded-full bg-[var(--accent)]/15"
            />
            <Image
              src={wordmark || logoLockup || logoMark}
              alt={brandName}
              width={160}
              height={44}
              className="skin-blend relative z-[1] h-10 w-auto max-w-[180px] object-contain object-left"
              priority
            />
            <span className="relative z-[1] mt-2 block text-[11px] font-semibold leading-4 text-[var(--fg)]/75">
              {slogan || "Panel de comunicaciones"}
            </span>
          </Link>
        ) : isEcloud ? (
          <Link
            href="/dashboard"
            className="relative mb-4 block overflow-hidden bg-[linear-gradient(135deg,color-mix(in_srgb,var(--accent)_88%,#0b3a66)_0%,color-mix(in_srgb,var(--teal)_70%,var(--accent))_100%)] px-5 pb-4 pt-5"
          >
            <span
              aria-hidden
              className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/15"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute -bottom-12 left-6 h-24 w-24 rounded-full bg-[var(--warning)]/25"
            />
            <Image
              src={wordmark || logoLockup || logoMark}
              alt={brandName}
              width={168}
              height={44}
              className="skin-blend relative z-[1] h-9 w-auto max-w-[190px] object-contain object-left"
              priority
            />
            <span className="relative z-[1] mt-2 block text-[11px] font-semibold leading-4 text-white/80">
              {slogan || "Panel de comunicaciones"}
            </span>
          </Link>
        ) : (
          <Link href="/dashboard" className="mb-8 flex items-center gap-3 px-1">
            <span className="neu-pressed-sm flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden !bg-white p-1.5">
              <Image
                src={logoMark}
                alt=""
                width={32}
                height={32}
                className="h-full w-full object-contain"
              />
            </span>
            <span className="leading-tight">
              <span className="font-script block text-base font-semibold tracking-tight">
                {primary}
              </span>
              <span className="block text-[11px] font-bold tracking-wide text-teal uppercase">
                {brandTagline || secondary}
              </span>
            </span>
          </Link>
        )}

        <nav className={cn("flex flex-1 flex-col gap-2", brandedHeader && "px-4")}>
          {NAV.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "neu-raised-sm flex items-center gap-3 px-4 py-3 text-sm font-semibold transition-all",
                  active
                    ? "!shadow-[inset_3px_3px_7px_var(--shadow-dark),inset_-3px_-3px_7px_var(--shadow-light)] text-accent"
                    : "text-muted hover:text-foreground",
                )}
                aria-current={active ? "page" : undefined}
              >
                <item.icon />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className={cn(brandedHeader ? "px-4 pb-4 pt-2" : "")}>
          <Link
            href="/settings"
            className={cn(
              "neu-raised-sm flex items-center gap-3 px-4 py-3 text-sm font-semibold",
              pathname.startsWith("/settings")
                ? "!shadow-[inset_3px_3px_7px_var(--shadow-dark),inset_-3px_-3px_7px_var(--shadow-light)] text-accent"
                : "text-muted hover:text-foreground",
            )}
          >
            <IconSettings />
            Ajustes
          </Link>
        </div>
      </div>
    </aside>
  );
}
