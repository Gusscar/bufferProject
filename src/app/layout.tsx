import type { Metadata } from "next";
import { Josefin_Sans, Fredoka } from "next/font/google";
import { getActiveSkin } from "@/lib/skins";
import "./globals.css";

const josefinSans = Josefin_Sans({
  variable: "--font-josefin-sans",
  subsets: ["latin"],
});

const fredoka = Fredoka({
  variable: "--font-fredoka",
  weight: ["500", "600", "700"],
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const skin = await getActiveSkin();
  return {
    title: {
      default: skin.name,
      template: `%s · ${skin.name}`,
    },
    description: skin.description,
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const skin = await getActiveSkin();

  return (
    <html
      lang="es"
      data-skin={skin.id}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${josefinSans.variable} ${fredoka.variable} h-full antialiased`}
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
