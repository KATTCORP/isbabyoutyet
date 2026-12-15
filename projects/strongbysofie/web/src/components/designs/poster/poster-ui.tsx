import type { ReactNode } from "react";

import type { Photo } from "@/lib/photos";

/** Focus ring in the section's own ink: plum on paper, gold on the dark bands. */
export const focusRing =
  "focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-(--p-focus) focus-visible:outline-solid";

/** A billing line in slab type ("HUVUDMATCH", "ENTRÉBILJETT"). */
export function Kicker(props: { children: ReactNode; className: string }) {
  return (
    <p className={`poster-slab text-[0.8125rem] uppercase sm:text-sm ${props.className}`}>
      {props.children}
    </p>
  );
}

/** A billing line on a swallow-tailed ribbon, for the sections of the bill. */
export function Ribbon(props: { children: ReactNode; className: string }) {
  return (
    <p className={`poster-ribbon poster-slab text-sm uppercase sm:text-base ${props.className}`}>
      {props.children}
    </p>
  );
}

/** A small printed star; colour comes from a `bg-*` class. */
export function Star(props: { className: string }) {
  return <span aria-hidden="true" className={`poster-star5 ${props.className}`} />;
}

type PrintTone = "blush" | "sun";

/** Shadow, mid-tone and highlight of each print, as sRGB channel tables. */
const printInks = {
  blush: { b: "0.24 0.47 0.87", g: "0.1 0.49 0.92", r: "0.29 0.85 0.99" },
  sun: { b: "0.24 0.36 0.8", g: "0.1 0.54 0.94", r: "0.29 0.86 1" },
} as const satisfies Record<PrintTone, { b: string; g: string; r: string }>;

/** Rec. 709 luma into every colour channel; alpha untouched. */
const luminanceMatrix = [
  "0.2126 0.7152 0.0722 0 0",
  "0.2126 0.7152 0.0722 0 0",
  "0.2126 0.7152 0.0722 0 0",
  "0 0 0 1 0",
].join(" ");

const printTones = ["blush", "sun"] as const satisfies ReadonlyArray<PrintTone>;

/**
 * The gradient maps `PosterPhoto` prints with: luminance first, then each
 * channel through its ink table. Rendered once, at the top of the page.
 */
export function PrintInks() {
  return (
    <svg aria-hidden="true" className="absolute size-0" focusable="false">
      {printTones.map((tone) => (
        <filter colorInterpolationFilters="sRGB" id={`poster-print-${tone}`} key={tone}>
          <feColorMatrix type="matrix" values={luminanceMatrix} />
          <feComponentTransfer>
            <feFuncR tableValues={printInks[tone].r} type="table" />
            <feFuncG tableValues={printInks[tone].g} type="table" />
            <feFuncB tableValues={printInks[tone].b} type="table" />
          </feComponentTransfer>
        </filter>
      ))}
    </svg>
  );
}

/**
 * One of Sofie's photos on the bill. `colour` pastes it in as it is, warmed a
 * touch towards the paper, so mums, babies and Sofie keep their own faces.
 * `blush` and `sun` run it through the press in two inks, for the smaller
 * pictures without babies in them; `lift` brightens a dark original before it
 * goes to print (1 leaves it alone).
 */
export function PosterPhoto(props: {
  className: string;
  eager: boolean;
  imgClassName: string;
  lift: number;
  photo: Photo;
  tone: PrintTone | "colour";
}) {
  const filter =
    props.tone === "colour"
      ? undefined
      : `brightness(${props.lift}) url(#poster-print-${props.tone})`;
  return (
    <div
      className={`poster-photo ${props.tone === "colour" ? "poster-photo-colour" : ""} ${props.className}`}
    >
      <img
        alt={props.photo.alt()}
        className={props.imgClassName}
        decoding="async"
        fetchPriority={props.eager ? "high" : "auto"}
        height={props.photo.height}
        loading={props.eager ? "eager" : "lazy"}
        src={props.photo.src}
        style={{ filter }}
        width={props.photo.width}
      />
    </div>
  );
}

const pennantInks = [
  "fill-(--p-tomato)",
  "fill-(--p-gold)",
  "fill-(--p-blush)",
  "fill-(--p-ink)",
  "fill-(--p-gold)",
] as const;

const swagWidth = 240;
const swagCount = 12;
const pennantsPerSwag = 6;
const stringTop = 5;

/** How far the string hangs at `x`: twelve shallow swags pinned every 240 units. */
function stringY(x: number) {
  const t = (((x % swagWidth) + swagWidth) % swagWidth) / swagWidth;
  return stringTop + 4 * 20 * t * (1 - t);
}

const pennants = Array.from({ length: swagCount * pennantsPerSwag }, (_, index) => {
  const step = swagWidth / pennantsPerSwag;
  const left = index * step + 4;
  const right = (index + 1) * step - 4;
  const middle = (left + right) / 2;
  return `${left},${stringY(left).toFixed(1)} ${right},${stringY(right).toFixed(1)} ${middle},${(stringY(middle) + 34).toFixed(1)}`;
});

const stringPath = Array.from(
  { length: swagCount },
  (_, index) =>
    `M${index * swagWidth},${stringTop} Q${index * swagWidth + swagWidth / 2},${stringTop + 40} ${(index + 1) * swagWidth},${stringTop}`,
).join(" ");

/** A string of pennants hung across the top of the bill. Give it a height. */
export function Bunting(props: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      className={props.className}
      preserveAspectRatio="xMidYMin slice"
      viewBox={`0 0 ${swagWidth * swagCount} 64`}
    >
      {pennants.map((points, index) => (
        <polygon className={pennantInks[index % pennantInks.length]} key={points} points={points} />
      ))}
      <path className="fill-none stroke-(--p-ink)" d={stringPath} strokeWidth="2" />
    </svg>
  );
}

const petalCount = 16;

const petals = Array.from({ length: petalCount }, (_, index) => {
  const angle = (index / petalCount) * Math.PI * 2;
  return { cx: (60 + Math.cos(angle) * 46).toFixed(1), cy: (60 + Math.sin(angle) * 46).toFixed(1) };
});

/** A prize rosette with two ribbon tails; children sit in its round centre. */
export function Rosette(props: { children: ReactNode; className: string }) {
  return (
    <div className={props.className}>
      <div className="poster-rosette relative">
        <svg aria-hidden="true" className="block w-full" viewBox="0 0 120 168">
          <path className="fill-(--p-tomato-deep)" d="M34 92 22 166l17-11 14 11 9-70z" />
          <path className="fill-(--p-tomato)" d="M86 92l12 74-17-11-14 11-9-70z" />
          {petals.map((petal) => (
            <circle
              className="fill-(--p-tomato)"
              cx={petal.cx}
              cy={petal.cy}
              key={`${petal.cx}-${petal.cy}`}
              r="12.5"
            />
          ))}
          <circle className="fill-(--p-gold)" cx="60" cy="60" r="46" />
          <circle
            className="fill-none stroke-(--p-ink)"
            cx="60"
            cy="60"
            r="41"
            strokeDasharray="1 4"
            strokeLinecap="round"
            strokeWidth="1.5"
          />
        </svg>
        <div className="poster-rosette-text">{props.children}</div>
      </div>
    </div>
  );
}
