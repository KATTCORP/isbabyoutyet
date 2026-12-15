/** What `/designs` shows about each variant under `/designs/<slug>`, in order. */
type DesignInfo = {
  /** Added in the "bold and friendly" round; the others were reworked in it. */
  readonly isNew: boolean;
  /** What we call the design, the same in every language: its slug, capitalised. */
  readonly name: string;
  readonly slug: "wraps" | "hej" | "bloom" | "nest" | "zine" | "poster" | "editorial" | "kinetic";
  /** The design's main colours, strongest first. */
  readonly swatches: ReadonlyArray<string>;
};

export const DESIGNS: ReadonlyArray<DesignInfo> = [
  {
    isNew: true,
    name: "Wraps",
    slug: "wraps",
    swatches: ["#b3134b", "#f4c95d", "#ffd9e0", "#fff7ee"],
  },
  { isNew: true, name: "Hej", slug: "hej", swatches: ["#ff7859", "#ffd65c", "#cdbcff", "#ffc1d9"] },
  {
    isNew: false,
    name: "Bloom",
    slug: "bloom",
    swatches: ["#a8482b", "#f5b384", "#4e1f3d", "#f2e5d4"],
  },
  {
    isNew: false,
    name: "Nest",
    slug: "nest",
    swatches: ["#34564a", "#f4b8a0", "#cfdcca", "#f8f5ef"],
  },
  {
    isNew: false,
    name: "Zine",
    slug: "zine",
    swatches: ["#ff48b0", "#2338a0", "#ffd42e", "#f6efe0"],
  },
  {
    isNew: false,
    name: "Poster",
    slug: "poster",
    swatches: ["#e2492b", "#f4be3f", "#3b1531", "#fbf1dc"],
  },
  {
    isNew: false,
    name: "Editorial",
    slug: "editorial",
    swatches: ["#4a1f3d", "#ff7fa0", "#f3d9d6", "#f6efe8"],
  },
  {
    isNew: false,
    name: "Kinetic",
    slug: "kinetic",
    swatches: ["#ff6f91", "#ffd86b", "#2b1230", "#fbf5ec"],
  },
];

/** The design's name for a page title or a label. */
export function designName(slug: DesignInfo["slug"]): string {
  return DESIGNS.find((design) => design.slug === slug)?.name ?? slug;
}
