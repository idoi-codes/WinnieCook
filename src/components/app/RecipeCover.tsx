"use client";

import { useEffect, useRef, useState } from "react";
import { BRAND_LOGO, getRecipeArt } from "@/lib/preferences";

export default function RecipeCover({
  recipe,
  className = "",
  rounded = "rounded-2xl",
}: {
  recipe: { title: string; proteinType: string; slug?: string };
  className?: string;
  rounded?: string;
}) {
  const art = getRecipeArt(recipe);
  const [photoFailed, setPhotoFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setPhotoFailed(false);
  }, [art.image]);

  // Foto yang 404 sebelum hidrasi tidak memicu onError, jadi cek manual.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setPhotoFailed(true);
    }
  }, [art.image, photoFailed]);

  const showPhoto = !photoFailed;

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${art.gradient} ${rounded} ${className}`}
    >
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          src={art.image}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setPhotoFailed(true)}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center p-2">
          <span className="flex aspect-square w-[46%] max-w-24 items-center justify-center overflow-hidden rounded-full bg-white/90 shadow-soft ring-1 ring-white/70">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={BRAND_LOGO}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="h-full w-full object-contain p-1"
            />
          </span>
        </div>
      )}
    </div>
  );
}
