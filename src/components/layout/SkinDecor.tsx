import Image from "next/image";
import type { SkinDefinition } from "@/lib/skins";

/** Ambient decorations per skin. */
export function SkinDecor({ skin }: { skin: SkinDefinition }) {
  if (!skin.decor) return null;

  if (skin.id === "tribuu") {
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

  if (skin.id === "ecloud") {
    const d = skin.decor;
    return (
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {d.mark && (
          <>
            <Image
              src={d.mark}
              alt=""
              width={120}
              height={120}
              className="skin-blend absolute top-16 right-[4%] hidden h-20 w-20 opacity-35 xl:block"
            />
            <Image
              src={d.mark}
              alt=""
              width={72}
              height={72}
              className="skin-blend absolute bottom-28 left-[3%] hidden h-12 w-12 opacity-25 2xl:block"
            />
          </>
        )}
        {d.atmosphere && (
          <Image
            src={d.atmosphere}
            alt=""
            width={900}
            height={600}
            className="absolute -right-24 -bottom-16 hidden h-56 w-auto rotate-[-8deg] opacity-20 blur-[1px] 2xl:block"
            priority={false}
          />
        )}
      </div>
    );
  }

  return null;
}
