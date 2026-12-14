"use client";

import type { ImageLoaderProps } from "next/image";

export default function imageLoader({ src }: ImageLoaderProps): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  if (
    !basePath ||
    src.startsWith("http://") ||
    src.startsWith("https://") ||
    src.startsWith("data:") ||
    src.startsWith(`${basePath}/`)
  ) {
    return src;
  }
  return `${basePath}${src.startsWith("/") ? src : `/${src}`}`;
}
