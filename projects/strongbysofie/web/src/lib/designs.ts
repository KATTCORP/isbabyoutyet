/** What `/designs` shows about each variant under `/designs/<slug>`, in order. */
type DesignInfo = {
  /** Added in the latest round; the others have been reworked since Sofie first saw them. */
  readonly isNew: boolean;
  /** What we call the design, the same in every language: its slug, capitalised. */
  readonly name: string;
  readonly slug:
    | "noir"
    | "steph"
    | "wraps"
    | "hej"
    | "bloom"
    | "nest"
    | "zine"
    | "poster"
    | "editorial"
    | "kinetic";
  /** The design's main colours, strongest first. */
  readonly swatches: ReadonlyArray<string>;
};

export const DESIGNS: ReadonlyArray<DesignInfo> = [
  {
    isNew: true,
    name: "Noir",
    slug: "noir",
    swatches: ["#0d0b0a", "#ecd2c2", "#f6eee7", "#b9ada5"],
  },
  {
    isNew: true,
    name: "Steph",
    slug: "steph",
    swatches: ["#a44d61", "#35292b", "#f9f1ec", "#fffcf9"],
  },
  {
    isNew: false,
    name: "Wraps",
    slug: "wraps",
    swatches: ["#b3134b", "#f4c95d", "#ffd9e0", "#fff7ee"],
  },
  {
    isNew: false,
    name: "Hej",
    slug: "hej",
    swatches: ["#ff7859", "#ffd65c", "#cdbcff", "#ffc1d9"],
  },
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
