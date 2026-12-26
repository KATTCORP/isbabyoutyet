import { ConvexError } from "convex/values";
import { expect, test, vi } from "vitest";

import {
  courseGroup,
  coursePricesLabel,
  courseWhenLabel,
  draftsOf,
  filterShows,
  groupedCourses,
  orderedCourses,
  publishCourses,
} from "@/lib/admin-courses";
import type { AdminCourseSummary, CourseGroupContext, DaySpots } from "@/lib/admin-courses";
import { priceLabel } from "@/lib/course-format";
import { m } from "@/paraglide/messages";
import { adminCourse, courseId } from "@/test/adminFixtures";

const TODAY = "2026-12-16";

/** Every kind of course the admin lists, on Tuesdays, out of order. */
const COURSES = {
  closedOld: adminCourse({
    _id: courseId("closed-old"),
    startDate: "2026-03-03",
    status: "closed",
  }),
  draftLate: adminCourse({
    _id: courseId("draft-late"),
    startDate: "2027-01-05",
    status: "draft",
    weeks: 1,
  }),
  draftSoon: adminCourse({
    _id: courseId("draft-soon"),
    startDate: "2026-12-29",
    status: "draft",
    weeks: 1,
  }),
  // Still `open`, but its last class was in November.
  endedOpen: adminCourse({ _id: courseId("ended-open"), startDate: "2026-10-06" }),
  fullBySpots: adminCourse({ _id: courseId("full-by-spots"), startDate: "2027-02-02" }),
  fullByStatus: adminCourse({
    _id: courseId("full-by-status"),
    startDate: "2027-01-26",
    status: "full",
  }),
  // Started two weeks ago, ends in January: still open.
  ongoing: adminCourse({ _id: courseId("ongoing"), startDate: "2026-12-01" }),
  openLater: adminCourse({ _id: courseId("open-later"), startDate: "2027-01-19" }),
  openSoon: adminCourse({ _id: courseId("open-soon"), startDate: "2027-01-12" }),
} as const satisfies Record<string, AdminCourseSummary>;

const NONE_LEFT: ReadonlyArray<DaySpots> = [{ id: "tue", spotsLeft: 0 }];

const CONTEXT: CourseGroupContext = {
  spots: new Map([
    ["full-by-spots", NONE_LEFT],
    ["open-soon", [{ id: "tue", spotsLeft: 3 }]],
  ]),
  today: TODAY,
};

function ids(courses: ReadonlyArray<AdminCourseSummary>) {
  return courses.map((course) => course._id);
}

test("drafts come first, then open, then full, then past, each in an order that explains itself", () => {
  const shuffled = Object.values(COURSES).toReversed();

  expect(
    groupedCourses(shuffled, CONTEXT).map((entry) => [entry.group, ids(entry.courses)]),
  ).toEqual([
    ["draft", ["draft-soon", "draft-late"]],
    ["open", ["ongoing", "open-soon", "open-later"]],
    ["full", ["full-by-status", "full-by-spots"]],
    // Most recently ended first.
    ["past", ["ended-open", "closed-old"]],
  ]);
  expect(ids(orderedCourses(shuffled, CONTEXT))).toEqual([
    "draft-soon",
    "draft-late",
    "ongoing",
    "open-soon",
    "open-later",
    "full-by-status",
    "full-by-spots",
    "ended-open",
    "closed-old",
  ]);
});

test("a course is full when marked so or when no day has a place left; a draft stays a draft", () => {
  const someLeft: CourseGroupContext = {
    spots: new Map([
      [
        "c",
        [
          { id: "tue", spotsLeft: 0 },
          { id: "thu", spotsLeft: 1 },
        ],
      ],
    ]),
    today: TODAY,
  };
  const twoDays = adminCourse({
    _id: courseId("c"),
    sessions: [
      { endTime: "11:00", id: "tue", note: null, startTime: "10:00", weekday: 2 },
      { endTime: "11:00", id: "thu", note: null, startTime: "10:00", weekday: 4 },
    ],
  });
  expect(courseGroup(twoDays, someLeft)).toBe("open");
  expect(courseGroup(twoDays, { spots: new Map([["c", NONE_LEFT]]), today: TODAY })).toBe("full");
  // No limit is never full, and a course with nothing counted yet is open.
  expect(
    courseGroup(twoDays, {
      spots: new Map([["c", [{ id: "tue", spotsLeft: null }]]]),
      today: TODAY,
    }),
  ).toBe("open");
  expect(courseGroup(twoDays, { spots: new Map(), today: TODAY })).toBe("open");
  // A draft whose date has passed still needs Sofie.
  expect(courseGroup({ ...COURSES.closedOld, status: "draft" }, CONTEXT)).toBe("draft");
  // A full course that is over is past.
  expect(courseGroup({ ...COURSES.endedOpen, status: "full" }, CONTEXT)).toBe("past");
});

test("the filters: everything, what is live, drafts, and what is over", () => {
  expect(filterShows("all", "past")).toBe(true);
  expect(filterShows("upcoming", "open")).toBe(true);
  expect(filterShows("upcoming", "full")).toBe(true);
  expect(filterShows("upcoming", "draft")).toBe(false);
  expect(filterShows("draft", "draft")).toBe(true);
  expect(filterShows("past", "open")).toBe(false);
});

test("the overview's drafts are soonest first", () => {
  expect(ids(draftsOf(Object.values(COURSES)))).toEqual(["draft-soon", "draft-late"]);
});

test("a single class is named by its date, a round by its start and weeks; prices cheapest first", () => {
  expect(courseWhenLabel(COURSES.draftSoon, "sv")).toBe("29\u00A0december\u00A02026");
  expect(courseWhenLabel(COURSES.openLater, "sv")).toBe(
    m.admin_course_round_when({ start: "19\u00A0januari\u00A02027", weeks: 6 }),
  );
  expect(coursePricesLabel(COURSES.openLater, "sv")).toBe(
    `${priceLabel(960, "sv")} · ${priceLabel(1650, "sv")}`,
  );
});

test("publishing sets each course open, and says which failed and why", async () => {
  const publish = vi.fn<(id: string) => Promise<null>>().mockResolvedValue(null);
  await publishCourses({ ids: [COURSES.draftSoon._id, COURSES.draftLate._id], publish });
  expect(publish.mock.calls).toEqual([["draft-soon"], ["draft-late"]]);

  const past = new ConvexError({ code: "COURSE_REJECTED", problems: ["PAST_COURSE_NOT_CLOSED"] });
  const refusing = vi
    .fn<(id: string) => Promise<null>>()
    .mockImplementation(async (id) => (id === "draft-late" ? await Promise.reject(past) : null));
  await expect(
    publishCourses({ ids: [COURSES.draftSoon._id, COURSES.draftLate._id], publish: refusing }),
  ).rejects.toThrow(
    m.admin_publish_some_failed({
      failed: 1,
      problem: m.admin_problem_past_course_not_closed(),
      total: 2,
    }),
  );
  // Both were tried: the one the backend accepted is published.
  expect(refusing).toHaveBeenCalledTimes(2);

  await expect(publishCourses({ ids: [COURSES.draftLate._id], publish: refusing })).rejects.toThrow(
    m.admin_problem_past_course_not_closed(),
  );
  await expect(
    publishCourses({
      ids: [COURSES.draftSoon._id],
      publish: () => Promise.reject(new Error("offline")),
    }),
  ).rejects.toThrow(m.admin_publish_failed());
  await expect(
    publishCourses({
      ids: [COURSES.draftSoon._id],
      // oxlint-disable-next-line prefer-promise-reject-errors -- what an untyped rejection looks like
      publish: () => Promise.reject("offline"),
    }),
  ).rejects.toThrow(m.admin_publish_failed());
});
