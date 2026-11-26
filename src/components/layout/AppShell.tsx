import type { ReactNode } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { SkinDecor } from "@/components/layout/SkinDecor";
import { MobileNav, Topbar } from "@/components/layout/Topbar";
import { getActiveSkin } from "@/lib/skins";

export async function AppShell({ children }: { children: ReactNode }) {
  const skin = await getActiveSkin();

  return (
    <div className="relative min-h-screen">
      <SkinDecor skin={skin} />
      <div className="relative z-10 mx-auto flex max-w-7xl gap-6 px-4 py-6 sm:px-6">
        <Sidebar
          brandName={skin.name}
          brandTagline={skin.tagline}
          slogan={skin.slogan}
          logoMark={skin.logoMark}
          logoLockup={skin.logoLockup}
          wordmark={skin.wordmark}
          skinId={skin.id}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-6 pb-16 lg:pb-8">
          <Topbar skinId={skin.id} slogan={skin.slogan} />
          {children}
        </div>
      </div>
      <MobileNav />
    </div>
  );
}
