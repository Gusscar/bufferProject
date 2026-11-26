import Image from "next/image";
import type { SkinDefinition } from "@/lib/skins";

/** Ambient decorations for Tribuu (assets from guuru-storefront). */
export function SkinDecor({ skin }: { skin: SkinDefinition }) {
  if (skin.id !== "tribuu" || !skin.decor) return null;
  const d = skin.decor;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {d.greenStar && (
        <Image
          src={d.greenStar}
          alt=""
          width={72}
          height={72}
          className="skin-blend absolute top-24 right-[5%] hidden h-14 w-14 opacity-50 xl:block"
        />
      )}
      {d.blueStar && (
        <Image
          src={d.blueStar}
          alt=""
          width={40}
          height={40}
          className="skin-blend absolute top-[42%] left-[2%] hidden h-8 w-8 opacity-40 xl:block"
        />
      )}
      {d.orangeHand && (
        <Image
          src={d.orangeHand}
          alt=""
          width={100}
          height={140}
          className="skin-blend absolute right-[-10px] bottom-32 hidden h-28 w-auto opacity-55 2xl:block"
        />
      )}
      {d.waveFooter && (
        <Image
          src={d.waveFooter}
          alt=""
          width={1400}
          height={180}
          className="absolute inset-x-0 bottom-0 h-14 w-full object-cover object-top opacity-70 sm:h-20"
          priority={false}
        />
      )}
    </div>
  );
}
