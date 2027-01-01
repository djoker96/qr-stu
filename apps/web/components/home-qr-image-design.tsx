"use client";

import Image from "next/image";
import { Check, ImageIcon } from "lucide-react";
import { useOptionalTranslations } from "@/lib/intl-client";
import { BackgroundOpacity } from "./qr-background-picker";
import picker from "@/app/home.module.css";

const IMAGE_BACKGROUNDS = [
  "lagoon", "silk", "prism", "honey", "dew", "pearls", "flutes", "opal",
  "lotus", "ginkgo", "glacier", "maple", "daisy", "lavender", "monstera", "feather",
  "balloon", "crane", "jellyfish", "cherries", "sail", "pinwheel", "moon", "whale",
];

export function HomeQrImageDesign({ image, onImage, opacity, onOpacity, disabled }: {
  image: string;
  disabled: boolean;
  onImage: (image: string) => void;
  opacity: number;
  onOpacity: (value: number) => void;
}) {
  const t = useOptionalTranslations("App");
  const title = t("qrPresetBackground");
  return (
    <fieldset disabled={disabled} aria-label={title} className="mt-6 min-w-0">
      <div className={picker.templateHeader}><h3><ImageIcon size={18} aria-hidden="true" />{title}</h3></div>
      <div className={`${picker.templateGrid} ${picker.backgroundGrid} ${picker.photoGrid}`}>
        {IMAGE_BACKGROUNDS.map((id) => {
          const src = `/marketing/home/backgrounds/${id}.webp`;
          const name = t(`qrPreset_${id}`);
          const selected = image === src;
          return (
            <button
              key={id}
              type="button"
              title={name}
              aria-label={`${title} ${name}`}
              aria-pressed={selected}
              onClick={() => onImage(src)}
            >
              <Image src={src} alt="" width={96} height={96} sizes="(max-width: 480px) 18vw, 96px" />
              {selected && <span className={picker.templateCheck}><Check size={13} strokeWidth={3} aria-hidden="true" /></span>}
            </button>
          );
        })}
      </div>
      {image && <BackgroundOpacity value={opacity} onChange={onOpacity} />}
    </fieldset>
  );
}
