import type { ComponentType } from "react";

import type { BrandViewProps } from "@/components/brands/content";
import { ChalkView } from "@/components/brands/chalk/chalk-view";
import { LapView } from "@/components/brands/lap/lap-view";
import { PunchView } from "@/components/brands/punch/punch-view";
import { TodayView } from "@/components/brands/today/today-view";
import { WeaveView } from "@/components/brands/weave/weave-view";
import { ComingSoonView } from "@/components/coming-soon";
import type { BrandKey } from "@/lib/brands";

/** The coming-soon page as each brand lays it out. */
export const brandViews = {
  chalk: ChalkView,
  lap: LapView,
  plum: ComingSoonView,
  punch: PunchView,
  today: TodayView,
  weave: WeaveView,
} as const satisfies Record<BrandKey, ComponentType<BrandViewProps>>;
