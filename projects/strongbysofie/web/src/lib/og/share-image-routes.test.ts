import { PLACEHOLDER_COURSES } from "@strongbysofie/backend/src/courses";
import type { PublicCourse } from "@strongbysofie/backend/src/courses";
import { describe, expect, it, vi } from "vitest";

import type { ReadPublicCourse } from "@/lib/calendar-routes";
import { courseShareElement, homeShareElement, renderShareImage } from "@/lib/og/og-image";
import type { ShareCardOptions } from "@/lib/og/share-courses";
import {
  courseShareCard,
  courseShareImagePath,
  homeShareCard,
  homeShareImagePath,
} from "@/lib/og/share-courses";
import { courseShareImageRoute, homeShareImageRoute } from "@/lib/og/share-image-routes";
import type { DrawShareImage, ReadPublicCourses } from "@/lib/og/share-image-routes";

const MAMMA = PLACEHOLDER_COURSES.find((course) => course.slug === "mammatraning-var-2027");
if (!MAMMA) {
  throw new Error("no placeholder mammatraning-var-2027");
}
const COURSES: ReadonlyArray<PublicCourse> = PLACEHOLDER_COURSES;

/** The version an image's address ends in. */
function versionOf(path: string) {
  return path.split("/").at(-1) ?? "";
}

/** 1 December 2026, noon in Stockholm: every placeholder course is still coming up. */
const NOW = Date.parse("2026-12-01T11:00:00Z");
const TODAY = { locale: "sv", today: "2026-12-01" } as const satisfies ShareCardOptions;

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** A drawing that only says it was asked, for the routes' own decisions. */
function fakeDraw() {
  return vi.fn<DrawShareImage>(async () => new Uint8Array(PNG_SIGNATURE));
}

function readCourses(courses: ReadonlyArray<PublicCourse>) {
  return vi.fn<ReadPublicCourses>(async () => courses);
}

/** The backend's lookup: the course by its id, current slug or an old one. */
function readByRef(course: PublicCourse | null) {
  return vi.fn<ReadPublicCourse>(async (_query, args) =>
    course !== null && [course.id, course.slug, "mammatraning-2027"].includes(args.ref)
      ? course
      : null,
  );
}

type PngSize = { height: number; width: number };

/** A PNG's width and height, from its header. */
function pngSize(bytes: Uint8Array): PngSize {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { height: view.getUint32(20), width: view.getUint32(16) };
}

describe("/og/home/<version>", () => {
  it("draws the image when the version is the current one", async () => {
    const draw = fakeDraw();
    const version = versionOf(homeShareImagePath(homeShareCard(COURSES, TODAY)));

    const response = await homeShareImageRoute(readCourses(COURSES), {
      draw,
      now: NOW,
      query: "",
      version,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(draw).toHaveBeenCalledOnce();
  });

  it("sends an old version, or a bare language, to the current one", async () => {
    const draw = fakeDraw();
    const current = homeShareImagePath(homeShareCard(COURSES, TODAY));

    for (const version of ["sv", "sv-old123"]) {
      const response = await homeShareImageRoute(readCourses(COURSES), {
        draw,
        now: NOW,
        query: "",
        version,
      });
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(current);
    }
    expect(draw).not.toHaveBeenCalled();
  });

  it("moves on once a course changes: the old address redirects to a new one", async () => {
    const before = versionOf(homeShareImagePath(homeShareCard(COURSES, TODAY)));
    const changed = COURSES.map((course) =>
      course.id === MAMMA.id ? { ...course, status: "full" as const } : course,
    );

    const response = await homeShareImageRoute(readCourses(changed), {
      draw: fakeDraw(),
      now: NOW,
      query: "",
      version: before,
    });

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      homeShareImagePath(homeShareCard(changed, TODAY)),
    );
    expect(response.headers.get("location")).not.toContain(before);
  });

  it("sends the current address with a query to it without, rather than drawing it again", async () => {
    const draw = fakeDraw();
    const current = homeShareImagePath(homeShareCard(COURSES, TODAY));

    const response = await homeShareImageRoute(readCourses(COURSES), {
      draw,
      now: NOW,
      query: "?r=x",
      version: versionOf(current),
    });

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(current);
    expect(draw).not.toHaveBeenCalled();
  });

  it("is not found in a language the site doesn't have", async () => {
    const read = readCourses(COURSES);

    const response = await homeShareImageRoute(read, {
      draw: fakeDraw(),
      now: NOW,
      query: "",
      version: "de",
    });

    expect(response.status).toBe(404);
    expect(read).not.toHaveBeenCalled();
  });
});

describe("/og/course/<ref>/<version>", () => {
  it("draws the course's image at its current slug and version", async () => {
    const draw = fakeDraw();
    const version = versionOf(courseShareImagePath(MAMMA.slug, courseShareCard(MAMMA, TODAY)));

    const response = await courseShareImageRoute(readByRef(MAMMA), {
      draw,
      now: NOW,
      query: "",
      ref: MAMMA.slug,
      version,
    });

    expect(response.status).toBe(200);
    expect(draw).toHaveBeenCalledOnce();
  });

  it("sends an id, an old slug or an old version to the current address", async () => {
    const current = courseShareImagePath(
      MAMMA.slug,
      courseShareCard(MAMMA, { ...TODAY, locale: "en" }),
    );

    for (const ref of [MAMMA.id, "mammatraning-2027", MAMMA.slug]) {
      const response = await courseShareImageRoute(readByRef(MAMMA), {
        draw: fakeDraw(),
        now: NOW,
        query: "",
        ref,
        version: "en",
      });
      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(current);
    }
  });

  it("is not found for a draft or an unknown course", async () => {
    const response = await courseShareImageRoute(readByRef(null), {
      draw: fakeDraw(),
      now: NOW,
      query: "",
      ref: "utkast",
      version: "sv",
    });

    expect(response.status).toBe(404);
  });
});

describe("drawing", () => {
  it("draws a 1200 by 630 PNG with courses, without any, and for one course", async () => {
    const images = [
      await renderShareImage(homeShareElement(homeShareCard(COURSES, TODAY))),
      await renderShareImage(homeShareElement(homeShareCard([], TODAY))),
      await renderShareImage(courseShareElement(courseShareCard(MAMMA, TODAY))),
    ];

    for (const image of images) {
      expect(Array.from(image.subarray(0, 8))).toEqual(PNG_SIGNATURE);
      expect(pngSize(image)).toEqual({ height: 630, width: 1200 });
    }
    // The card with courses is not the brand card.
    expect(images[0]?.byteLength).not.toBe(images[1]?.byteLength);
  });
});
