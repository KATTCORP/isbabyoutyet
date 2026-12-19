/**
 * The share images, drawn on the server: a React tree laid out by satori
 * into SVG, and that SVG rendered to a 1200 by 630 PNG by resvg, as Is Baby
 * Out Yet?'s are. The site's own look: the logo in bone on night, the
 * course cards in cream with a blush edge, Barlow Condensed, Jost and Mr
 * Dafoe, and one of Sofie's photos pinned up like a print.
 *
 * Everything it draws is bundled (the fonts from `@fontsource`, the photo
 * crops beside this file), so drawing one fetches nothing.
 */
import { Resvg } from "@resvg/resvg-js";
import barlowCondensedBold from "@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff?inline";
import jostMedium from "@fontsource/jost/files/jost-latin-500-normal.woff?inline";
import jostSemiBold from "@fontsource/jost/files/jost-latin-600-normal.woff?inline";
import mrDafoe from "@fontsource/mr-dafoe/files/mr-dafoe-latin-400-normal.woff?inline";
import { PRODUCTION_SITE_URL } from "@strongbysofie/backend/src/site";
import type { CourseKind } from "@strongbysofie/backend/src/courses";
import type { CSSProperties, ReactElement } from "react";
import satori from "satori";

import { FIGURE_PATH, FIGURE_TRANSFORM, LETTERS } from "@/components/logo-figure";
import bodyKick from "@/lib/og/body-kick.jpg?inline";
import groupCheer from "@/lib/og/group-cheer.jpg?inline";
import padsAndBaby from "@/lib/og/pads-and-baby.jpg?inline";
import { SHARE_IMAGE_HEIGHT, SHARE_IMAGE_WIDTH } from "@/lib/og/share-courses";
import type { CourseShareCard, HomeShareCard, ShareCourse } from "@/lib/og/share-courses";
import { m } from "@/paraglide/messages";

/** The site's palette (`styles/app.css`). */
const C = {
  ash: "#b9ada5",
  blush: "#ecd2c2",
  blushDeep: "#e2bfac",
  bone: "#f4ece5",
  cream: "#f6eee7",
  espresso: "#201311",
  ink: "#14110f",
  inkSoft: "#594f49",
  night: "#0d0b0a",
  stamp: "#a12a1c",
} as const satisfies Record<string, string>;

const DISPLAY = "Barlow Condensed";
const SANS = "Jost";
const SCRIPT = "Mr Dafoe";

const SITE_HOST = new URL(PRODUCTION_SITE_URL).host;

/** A bundled `data:` URL's bytes, as satori takes a font. */
function bytesOf(dataUrl: string) {
  const bytes = Buffer.from(dataUrl.slice(dataUrl.indexOf(",") + 1), "base64");
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

type SatoriFont = {
  readonly data: ArrayBuffer;
  readonly name: string;
  readonly style: "normal";
  readonly weight: 400 | 500 | 600 | 700;
};

const FONTS: ReadonlyArray<SatoriFont> = [
  { data: bytesOf(barlowCondensedBold), name: DISPLAY, style: "normal", weight: 700 },
  { data: bytesOf(jostMedium), name: SANS, style: "normal", weight: 500 },
  { data: bytesOf(jostSemiBold), name: SANS, style: "normal", weight: 600 },
  { data: bytesOf(mrDafoe), name: SCRIPT, style: "normal", weight: 400 },
];

/** The photo a course's image is pinned with: a class of its kind. */
const KIND_PHOTOS = {
  mammatraning: padsAndBaby,
  tjejtraning: bodyKick,
} as const satisfies Record<CourseKind, string>;

/** Draws `element` as the PNG bytes of a share image. */
export async function renderShareImage(element: ReactElement) {
  const svg = await satori(element, {
    fonts: [...FONTS],
    height: SHARE_IMAGE_HEIGHT,
    width: SHARE_IMAGE_WIDTH,
  });
  return new Resvg(svg, { fitTo: { mode: "width", value: SHARE_IMAGE_WIDTH } }).render().asPng();
}

/** The logo in one colour: STRONG with the fighter for the O, "by Sofie" ruled off below. */
function Logo(props: { readonly color: string; readonly width: number }) {
  const rule: CSSProperties = { backgroundColor: props.color, display: "flex", flex: 1, height: 2 };
  return (
    <div style={{ display: "flex", flexDirection: "column", width: props.width }}>
      <svg
        fill={props.color}
        height={(props.width * 100) / 410}
        viewBox="0 0 410 100"
        width={props.width}
      >
        <path d={LETTERS} fillRule="evenodd" />
        <rect fill="none" height="99" stroke={props.color} width="62.5" x="205.5" y="0.5" />
        <path d={FIGURE_PATH} transform={FIGURE_TRANSFORM} />
      </svg>
      <div
        style={{
          alignItems: "center",
          color: props.color,
          display: "flex",
          fontFamily: SANS,
          fontSize: props.width * 0.045,
          fontWeight: 500,
          gap: props.width * 0.03,
          letterSpacing: props.width * 0.022,
          marginTop: props.width * 0.03,
        }}
      >
        <div style={rule} />
        {m.og_byline()}
        <div style={rule} />
      </div>
    </div>
  );
}

/** One of Sofie's photos as a print pinned to the wall: a cream border, tape, a tilt. */
function PinnedPhoto(props: { readonly src: string }) {
  return (
    <div
      style={{
        display: "flex",
        position: "absolute",
        right: 64,
        top: 62,
        transform: "rotate(3deg)",
      }}
    >
      <div
        style={{
          backgroundColor: C.cream,
          boxShadow: `14px 14px 0 ${C.blushDeep}`,
          display: "flex",
          padding: 14,
        }}
      >
        <img height={462} src={props.src} style={{ objectFit: "cover" }} width={330} />
      </div>
      <div
        style={{
          backgroundColor: "rgba(236, 210, 194, 0.82)",
          display: "flex",
          height: 34,
          left: 120,
          position: "absolute",
          top: -16,
          transform: "rotate(-6deg)",
          width: 120,
        }}
      />
    </div>
  );
}

/** The night background, a little warmer where the light falls. */
function Frame(props: { readonly children: ReactElement | ReadonlyArray<ReactElement> }) {
  return (
    <div
      style={{
        backgroundColor: C.night,
        backgroundImage: `radial-gradient(circle at 78% 30%, ${C.espresso} 0%, ${C.night} 62%)`,
        color: C.bone,
        display: "flex",
        fontFamily: SANS,
        height: "100%",
        position: "relative",
        width: "100%",
      }}
    >
      {props.children}
    </div>
  );
}

/** "Fullbokad" stamped across a card, a little crooked. */
function Stamp(props: { readonly label: string; readonly size: number }) {
  return (
    <div
      style={{
        border: `3px solid ${C.stamp}`,
        color: C.stamp,
        display: "flex",
        fontFamily: DISPLAY,
        fontSize: props.size,
        fontWeight: 700,
        letterSpacing: 1.5,
        padding: "2px 12px",
        textTransform: "uppercase",
        transform: "rotate(-7deg)",
      }}
    >
      {props.label}
    </div>
  );
}

/** A small square tag: the course's kind. */
function KindTag(props: { readonly label: string; readonly size: number }) {
  return (
    <div
      style={{
        alignSelf: "flex-start",
        backgroundColor: C.blush,
        color: C.ink,
        display: "flex",
        flexShrink: 0,
        fontSize: props.size,
        fontWeight: 600,
        letterSpacing: props.size * 0.14,
        padding: `${props.size * 0.2}px ${props.size * 0.6}px`,
        textTransform: "uppercase",
        whiteSpace: "nowrap",
      }}
    >
      {props.label}
    </div>
  );
}

/** One course on the home page's image: a cream card with a blush edge. */
function CourseRow(props: { readonly course: ShareCourse }) {
  const course = props.course;
  return (
    <div
      style={{
        alignItems: "center",
        backgroundColor: course.full === null ? C.cream : "#e9e0d8",
        boxShadow: `7px 7px 0 ${C.blushDeep}`,
        color: C.ink,
        display: "flex",
        padding: "13px 22px 14px",
        width: 640,
      }}
    >
      <div style={{ display: "flex", flex: 1, flexDirection: "column", gap: 5, minWidth: 0 }}>
        <div style={{ alignItems: "center", display: "flex", gap: 14 }}>
          <div
            style={{
              display: "block",
              flexShrink: 1,
              fontFamily: DISPLAY,
              fontSize: 36,
              fontWeight: 700,
              lineHeight: 1,
              overflow: "hidden",
              textOverflow: "ellipsis",
              textTransform: "uppercase",
              whiteSpace: "nowrap",
            }}
          >
            {course.title}
          </div>
          <KindTag label={course.kindLabel} size={14} />
        </div>
        <div style={{ color: C.inkSoft, display: "flex", fontSize: 21, fontWeight: 500 }}>
          {`${course.when} · ${course.start}`}
        </div>
      </div>
      {course.full === null ? null : <Stamp label={course.full} size={24} />}
    </div>
  );
}

/** The home page's image with courses: what's coming up, and where to book it. */
function CoursesCard(props: { readonly card: HomeShareCard }) {
  const card = props.card;
  return (
    <Frame>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "46px 0 40px 60px",
        }}
      >
        <div style={{ alignItems: "flex-end", display: "flex", gap: 26 }}>
          <Logo color={C.bone} width={260} />
          <div
            style={{
              color: C.blush,
              display: "flex",
              fontFamily: SCRIPT,
              fontSize: 64,
              lineHeight: 1,
              marginBottom: 2,
              transform: "rotate(-4deg)",
            }}
          >
            {m.og_courses_heading({}, { locale: card.locale })}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 17 }}>
          {card.courses.map((course) => (
            <CourseRow course={course} key={`${course.title}-${course.start}`} />
          ))}
        </div>
        <div
          style={{
            alignItems: "center",
            color: C.bone,
            display: "flex",
            fontSize: 23,
            fontWeight: 600,
            gap: 14,
          }}
        >
          {card.more > 0 ? (
            <div style={{ color: C.blush, display: "flex" }}>
              {m.og_more_courses({ count: card.more }, { locale: card.locale })}
            </div>
          ) : null}
          {card.more > 0 ? <div style={{ color: C.ash, display: "flex" }}>·</div> : null}
          <div style={{ display: "flex", letterSpacing: 1 }}>
            {m.og_book_at({ host: SITE_HOST }, { locale: card.locale })}
          </div>
        </div>
      </div>
      <PinnedPhoto src={groupCheer} />
    </Frame>
  );
}

/** The home page's image with no course coming up: Sofie's brand card. */
function BrandCard(props: { readonly locale: HomeShareCard["locale"] }) {
  return (
    <Frame>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 0 0 64px",
          width: 700,
        }}
      >
        <Logo color={C.bone} width={500} />
        <div
          style={{
            display: "flex",
            fontSize: 34,
            fontWeight: 500,
            letterSpacing: 3,
            lineHeight: 1.3,
            marginTop: 40,
            textTransform: "uppercase",
            width: 540,
          }}
        >
          {m.home_hero_title({}, { locale: props.locale })}
        </div>
        <div
          style={{
            color: C.blush,
            display: "flex",
            fontFamily: SCRIPT,
            fontSize: 46,
            marginTop: 22,
            transform: "rotate(-3deg)",
            whiteSpace: "nowrap",
          }}
        >
          {m.og_brand_line({}, { locale: props.locale })}
        </div>
        <div
          style={{ color: C.ash, display: "flex", fontSize: 23, fontWeight: 600, marginTop: 24 }}
        >
          {SITE_HOST}
        </div>
      </div>
      <PinnedPhoto src={groupCheer} />
    </Frame>
  );
}

/** The home page's image: the courses coming up, or the brand card when none is. */
export function homeShareElement(card: HomeShareCard) {
  return card.courses.length === 0 ? (
    <BrandCard locale={card.locale} />
  ) : (
    <CoursesCard card={card} />
  );
}

/** Steps a title down as it gets longer, so it stays on two lines at most. */
function titleSize(title: string) {
  const length = [...title].length;
  if (length <= 14) {
    return 104;
  }
  if (length <= 22) {
    return 84;
  }
  return 66;
}

/** A course's own image, for its booking page: its name, when, from what price, and its state. */
export function courseShareElement(card: CourseShareCard) {
  const course = card.course;
  return (
    <Frame>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "50px 0 46px 64px",
          width: 640,
        }}
      >
        <Logo color={C.bone} width={230} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <KindTag label={course.kindLabel} size={20} />
          <div
            style={{
              display: "block",
              fontFamily: DISPLAY,
              fontSize: titleSize(course.title),
              fontWeight: 700,
              lineClamp: 2,
              lineHeight: 0.98,
              marginTop: 18,
              textTransform: "uppercase",
            }}
          >
            {course.title}
          </div>
          <div style={{ display: "flex", fontSize: 32, fontWeight: 500, marginTop: 22 }}>
            {course.when}
          </div>
          <div
            style={{ color: C.ash, display: "flex", fontSize: 28, fontWeight: 500, marginTop: 6 }}
          >
            {course.start}
          </div>
        </div>
        <div style={{ alignItems: "center", display: "flex", gap: 26 }}>
          {card.price === null || course.full !== null ? null : (
            <div
              style={{
                backgroundColor: C.cream,
                boxShadow: `6px 6px 0 ${C.blushDeep}`,
                color: C.ink,
                display: "flex",
                fontFamily: DISPLAY,
                fontSize: 32,
                fontWeight: 700,
                padding: "4px 18px",
                textTransform: "uppercase",
              }}
            >
              {card.price}
            </div>
          )}
          {course.full === null ? null : (
            <div style={{ backgroundColor: C.cream, display: "flex", padding: "6px 10px" }}>
              <Stamp label={course.full} size={32} />
            </div>
          )}
          <div style={{ color: C.ash, display: "flex", fontSize: 23, fontWeight: 600 }}>
            {SITE_HOST}
          </div>
        </div>
      </div>
      <PinnedPhoto src={KIND_PHOTOS[course.kind]} />
    </Frame>
  );
}
