import type { Photo } from "@/lib/photos";

/**
 * The widths Vercel's image optimizer may resize a photo to. The build passes
 * this list to Vercel, which refuses any other width.
 *
 * @internal Consumed by `vite.config.ts`, which `knip --production` does not trace.
 */
export const PHOTO_WIDTHS: ReadonlyArray<number> = [320, 480, 640, 828, 1080, 1200, 1400, 2000];

const QUALITY = 75;

type Resize = {
  readonly src: string;
  readonly width: number;
};

function optimizedUrl(resize: Resize): string {
  return `/_vercel/image?url=${encodeURIComponent(resize.src)}&w=${resize.width}&q=${QUALITY}`;
}

export type PhotoSources = {
  readonly src: string;
  /** `null` where there is no optimizer: the photo is served as the file it is. */
  readonly srcSet: string | null;
};

/**
 * Where an `<img>` gets a photo from. On Vercel the optimizer resizes it on
 * first request, picks AVIF or WebP for the browser, and caches the result, so
 * nothing is resized at build time. It never makes a photo wider than its
 * file. Anywhere else (`pnpm dev-sofie`, tests) the file is used as it is.
 */
export function photoSources(photo: Photo, optimized: boolean): PhotoSources {
  if (!optimized) {
    return { src: photo.src, srcSet: null };
  }
  const widths = PHOTO_WIDTHS.filter((width) => width <= photo.width);
  const largest = widths.at(-1);
  if (largest === undefined) {
    return { src: photo.src, srcSet: null };
  }
  return {
    src: optimizedUrl({ src: photo.src, width: largest }),
    srcSet: widths
      .map((width) => `${optimizedUrl({ src: photo.src, width })} ${width}w`)
      .join(", "),
  };
}
