import { list, put } from "@vercel/blob";
import { getStore } from "@/lib/store";
import type { BrandProfile } from "@/types";

export type SkinId = "ninos-de-la-luz" | "tribuu" | "ecloud";

export interface SkinTokens {
  bg: string;
  bgSoft: string;
  fg: string;
  muted: string;
  surface: string;
  shadowLight: string;
  shadowDark: string;
  accent: string;
  accentSoft: string;
  teal: string;
  tealSoft: string;
  danger: string;
  warning: string;
  radius: string;
}

export interface SkinDecor {
  greenStar?: string;
  blueStar?: string;
  yellowHand?: string;
  orangeHand?: string;
  family?: string;
  waveFooter?: string;
  waveDivider?: string;
  curveLine?: string;
  kidPointing?: string;
  bulb?: string;
  mark?: string;
  atmosphere?: string;
}

export interface SkinDefinition {
  id: SkinId;
  name: string;
  tagline: string;
  slogan?: string;
  description: string;
  logoMark: string;
  logoLockup: string;
  wordmark?: string;
  hero?: string;
  decor?: SkinDecor;
  brandDefaults: BrandProfile;
  tokens: SkinTokens;
}

export const SKINS: Record<SkinId, SkinDefinition> = {
  "ninos-de-la-luz": {
    id: "ninos-de-la-luz",
    name: "Niños de la Luz",
    tagline: "Venezuela",
    description: "Skin original: oro suave, verde salvia y neumorfismo cálido.",
    logoMark: "/brand/ninos-de-la-luz/logo-mark.png",
    logoLockup: "/brand/ninos-de-la-luz/logo-lockup.png",
    brandDefaults: {
      name: "Niños de la Luz Venezuela",
      mission: "Acompañar a niñas, niños y familias con luz, dignidad y esperanza.",
      tone: "Cálido, esperanzador y cercano. Sin paternalismo.",
      audience: "Donantes, voluntarios y familias en Venezuela y la diáspora.",
      visualStyle: "Oro suave, verde salvia, fotografías humanas y neumorfismo cálido.",
      hashtags: "#NiñosDeLaLuz #Venezuela #Solidaridad",
      cta: "¿Nos ayudas a seguir iluminando vidas? Comparte o escribe en comentarios.",
    },
    tokens: {
      bg: "#f4f3f0",
      bgSoft: "#e8eeea",
      fg: "#2f363f",
      muted: "#7a858c",
      surface: "#f4f3f0",
      shadowLight: "#ffffff",
      shadowDark: "#d9d5c9",
      accent: "#c99a3b",
      accentSoft: "#f3e3be",
      teal: "#657870",
      tealSoft: "#d8e0db",
      danger: "#d9534f",
      warning: "#eabb5e",
      radius: "22px",
    },
  },
  tribuu: {
    id: "tribuu",
    name: "Tribuu",
    tagline: "Colombia",
    slogan: "El bienestar de un niño se crea en equipo",
    description:
      "Assets del storefront Tribuu: logos coral, manos, estrellas, ola y tipografía Aminute.",
    logoMark: "/brand/tribuu/mini-logo.png",
    logoLockup: "/brand/tribuu/logo-lockup.png",
    wordmark: "/brand/tribuu/wordmark-coral.png",
    hero: "/brand/tribuu/hero.webp",
    decor: {
      greenStar: "/brand/tribuu/decor/green-star.png",
      blueStar: "/brand/tribuu/decor/blue-star.png",
      yellowHand: "/brand/tribuu/decor/yellow-hand.png",
      orangeHand: "/brand/tribuu/decor/orange-hand.png",
      family: "/brand/tribuu/decor/family.png",
      waveFooter: "/brand/tribuu/decor/wave-footer.png",
      waveDivider: "/brand/tribuu/decor/wave-divider.webp",
      curveLine: "/brand/tribuu/decor/curve-line.png",
      kidPointing: "/brand/tribuu/decor/kid-pointing.png",
      bulb: "/brand/tribuu/decor/bulb.png",
    },
    brandDefaults: {
      name: "Tribuu",
      mission:
        "Plataforma para todo lo que necesitan bebés y niñ@s: productos, servicios y comunidad para familias.",
      tone: "Cálido, cercano, alegre y claro. Sin tecnicismos; habla a mamás, papás y cuidadores.",
      audience: "Familias en Colombia con bebés y niños en crecimiento.",
      visualStyle:
        "Colores vivos (amarillo Tribuu, coral CTA, verde), fotografía de familia y productos infantiles, tipografía redondeada y amigable.",
      hashtags: "#Tribuu #FamiliaTribuu #Crianza",
      cta: "Descubre más en Tribuu y únete a la comunidad de familias.",
    },
    tokens: {
      bg: "#f7f5f2",
      bgSoft: "#ece8e3",
      fg: "#383638",
      muted: "#7a7775",
      surface: "#f7f5f2",
      shadowLight: "#ffffff",
      shadowDark: "#e5e2de",
      accent: "#ff665a",
      accentSoft: "#fff1ef",
      teal: "#02bb59",
      tealSoft: "#e6f8ee",
      danger: "#d64541",
      warning: "#ffce00",
      radius: "22px",
    },
  },
  ecloud: {
    id: "ecloud",
    name: "eCloud4",
    tagline: "Fintech",
    slogan: "Banca digital en la nube",
    description:
      "Skin eCloud4: azul cobalto, cian y menta con isotype y atmósfera del BO.",
    logoMark: "/brand/ecloud/logo-mark.png",
    logoLockup: "/brand/ecloud/logo-lockup.png",
    wordmark: "/brand/ecloud/wordmark.png",
    hero: "/brand/ecloud/hero.png",
    decor: {
      mark: "/brand/ecloud/decor/mark.png",
      atmosphere: "/brand/ecloud/decor/atmosphere.png",
    },
    brandDefaults: {
      name: "eCloud4",
      mission:
        "Plataforma fintech en la nube: pagos, banca y servicios digitales para empresas y usuarios.",
      tone: "Claro, confiable y moderno. Técnico cuando hace falta, sin jerga innecesaria.",
      audience: "Equipos de producto, operaciones y merchants que usan eCloud4.",
      visualStyle:
        "Gradientes azul–cian–menta, tipografía geométrica, fondos claros y acentos de nube.",
      hashtags: "#eCloud4 #Fintech #CloudBanking",
      cta: "Conoce eCloud4 y lleva tu operación financiera a la nube.",
    },
    tokens: {
      bg: "#f3f6fb",
      bgSoft: "#e7eef8",
      fg: "#131721",
      muted: "#6b7a90",
      surface: "#f3f6fb",
      shadowLight: "#ffffff",
      shadowDark: "#d4dce8",
      accent: "#1878c6",
      accentSoft: "#d6edff",
      teal: "#14b8a6",
      tealSoft: "#dff8f4",
      danger: "#f44336",
      warning: "#22d3ee",
      radius: "20px",
    },
  },
};

export const DEFAULT_SKIN_ID: SkinId = "ninos-de-la-luz";

const SKIN_PATH = "config/skin.json";

function blobConfigured(): boolean {
  return Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

function isSkinId(value: unknown): value is SkinId {
  return value === "ninos-de-la-luz" || value === "tribuu" || value === "ecloud";
}

export function listSkins(): SkinDefinition[] {
  return Object.values(SKINS);
}

export function getSkin(id?: string | null): SkinDefinition {
  if (isSkinId(id)) return SKINS[id];
  return SKINS[DEFAULT_SKIN_ID];
}

export async function getActiveSkinId(): Promise<SkinId> {
  const fromStore = getStore().skinId;
  if (isSkinId(fromStore)) return fromStore;

  if (blobConfigured()) {
    try {
      const { blobs } = await list({ prefix: SKIN_PATH, limit: 1 });
      const blob = blobs.find((b) => b.pathname === SKIN_PATH);
      if (blob) {
        const res = await fetch(blob.url, { cache: "no-store" });
        if (res.ok) {
          const json = (await res.json()) as { id?: string };
          if (isSkinId(json.id)) {
            getStore().skinId = json.id;
            return json.id;
          }
        }
      }
    } catch {
      /* fallback */
    }
  }

  return DEFAULT_SKIN_ID;
}

export async function getActiveSkin(): Promise<SkinDefinition> {
  return getSkin(await getActiveSkinId());
}

export async function setActiveSkinId(id: SkinId): Promise<SkinDefinition> {
  const previous = getSkin(getStore().skinId);
  const skin = getSkin(id);
  getStore().skinId = skin.id;

  // Solo reemplaza el branding si está vacío o sigue siendo el default del skin anterior.
  const brand = getStore().brand;
  const shouldResetBrand =
    !brand.name.trim() || brand.name === previous.brandDefaults.name;
  if (shouldResetBrand) {
    getStore().brand = { ...skin.brandDefaults };
  }

  if (blobConfigured()) {
    await put(SKIN_PATH, JSON.stringify({ id: skin.id }), {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
  }

  return skin;
}

/** CSS custom properties for inline style / data attributes. */
export function skinCssVars(skin: SkinDefinition): Record<string, string> {
  const t = skin.tokens;
  return {
    "--bg": t.bg,
    "--bg-soft": t.bgSoft,
    "--fg": t.fg,
    "--muted": t.muted,
    "--surface": t.surface,
    "--shadow-light": t.shadowLight,
    "--shadow-dark": t.shadowDark,
    "--accent": t.accent,
    "--accent-soft": t.accentSoft,
    "--teal": t.teal,
    "--teal-soft": t.tealSoft,
    "--danger": t.danger,
    "--warning": t.warning,
    "--radius": t.radius,
  };
}
