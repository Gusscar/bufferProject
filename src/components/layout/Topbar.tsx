"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  IconBell,
  IconCalendar,
  IconChat,
  IconDashboard,
  IconPosts,
  IconChart,
  IconSettings,
  IconSparkles,
} from "@/components/icons";
import { cn } from "@/lib/format";
import Link from "next/link";

const NAV = [
  { href: "/dashboard", label: "Panel", icon: IconDashboard },
  { href: "/posts", label: "Posts", icon: IconPosts },
  { href: "/inbox", label: "Inbox", icon: IconChat },
  { href: "/automations", label: "Auto", icon: IconSparkles },
  { href: "/calendar", label: "Calendario", icon: IconCalendar },
  { href: "/insights", label: "KPIs", icon: IconChart },
  { href: "/settings", label: "Ajustes", icon: IconSettings },
];

export function MobileNav() {
  const pathname = usePathname();
  return (
    <nav className="neu-raised fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-black/5 px-2 py-2 lg:hidden">
      {NAV.map((item) => {
        const active = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-label={item.label}
            title={item.label}
            className={cn(
              "neu-pressed-sm flex flex-col items-center gap-1 px-3 py-2 text-[10px] font-semibold",
              active ? "text-accent" : "text-muted",
            )}
          >
            <item.icon width={20} height={20} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Topbar({
  skinId,
  slogan,
}: {
  skinId?: string;
  slogan?: string;
} = {}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  const isTribuu = skinId === "tribuu";
  const isEcloud = skinId === "ecloud";
  const branded = isTribuu || isEcloud;

  return (
    <header
      className={cn(
        "neu-raised relative flex items-center justify-between overflow-hidden px-5 py-4",
        isTribuu && "bg-[color-mix(in_srgb,var(--warning)_18%,var(--surface))]",
        isEcloud && "bg-[color-mix(in_srgb,var(--accent-soft)_55%,var(--surface))]",
      )}
    >
      {isTribuu && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[var(--accent)]"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-[var(--warning)]/40"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-12 left-1/3 h-24 w-24 rounded-full bg-[var(--accent)]/10"
          />
        </>
      )}
      {isEcloud && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--accent),var(--warning),var(--teal))]"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-[var(--warning)]/25"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute -bottom-14 left-1/4 h-28 w-28 rounded-full bg-[var(--accent)]/12"
          />
        </>
      )}

      <div className="relative z-[1] min-w-0 pr-4">
        <p
          className={cn(
            "text-xs font-semibold uppercase tracking-widest",
            branded ? "text-[var(--fg)]/55" : "text-muted",
          )}
        >
          {isTribuu ? "Panel Tribuu" : isEcloud ? "Panel eCloud4" : "Panel de control"}
        </p>
        <p className="truncate text-sm font-semibold text-[var(--fg)] sm:text-base">
          {now
            ? new Intl.DateTimeFormat("es-CO", {
                weekday: "long",
                day: "numeric",
                month: "long",
              }).format(now)
            : "…"}
        </p>
        {branded && slogan && (
          <p className="mt-0.5 truncate text-xs text-[var(--fg)]/60 sm:text-[13px]">
            {slogan}
          </p>
        )}
      </div>

      <button
        aria-label="Notificaciones"
        className={cn(
          "neu-pressed-sm relative z-[1] flex h-11 w-11 shrink-0 items-center justify-center transition-colors",
          branded
            ? "bg-white text-[var(--accent)] hover:text-[var(--fg)]"
            : "text-muted hover:text-foreground",
        )}
      >
        <IconBell />
        <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--accent)] text-[9px] font-bold text-white">
          0
        </span>
      </button>
    </header>
  );
}
