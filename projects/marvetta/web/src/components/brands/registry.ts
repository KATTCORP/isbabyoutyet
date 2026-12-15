import type { ComponentType } from "react";

import { AtelierView } from "@/components/brands/atelier-view";
import { BloomView } from "@/components/brands/bloom-view";
import type { BrandViewProps } from "@/components/brands/content";
import { RingsideView } from "@/components/brands/ringside-view";
import { SignalView } from "@/components/brands/signal-view";
import { StudioView } from "@/components/brands/studio-view";
import { ComingSoonView } from "@/components/coming-soon";
import type { BrandKey } from "@/lib/brands";

/** The coming-soon page as each brand lays it out. */
export const brandViews = {
  atelier: AtelierView,
  bloom: BloomView,
  plum: ComingSoonView,
  ringside: RingsideView,
  signal: SignalView,
  studio: StudioView,
} as const satisfies Record<BrandKey, ComponentType<BrandViewProps>>;
