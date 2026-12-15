import { m } from "@/paraglide/messages";

/**
 * Placeholder photos (Unsplash License, see `public/placeholder/CREDITS.md`)
 * until Sofie sends her own. Every design picks from this set by key.
 */
export type Photo = {
  readonly alt: () => string;
  readonly height: number;
  readonly src: string;
  readonly width: number;
};

export const photos = {
  /** Portrait: woman in guard, Fairtex gloves, warm-lit gym with posters. */
  kickBag: {
    alt: m.photo_alt_kick_bag,
    height: 2399,
    src: "/placeholder/kick-bag.jpg",
    width: 1600,
  },
  /** Landscape: intense close-up, woman punching a yellow pad. */
  glovesPortrait: {
    alt: m.photo_alt_gloves_portrait,
    height: 1067,
    src: "/placeholder/gloves-portrait.jpg",
    width: 1600,
  },
  /** Portrait: woman boxing in a gym with photos on the wall. */
  bagWall: {
    alt: m.photo_alt_bag_wall,
    height: 2399,
    src: "/placeholder/bag-wall.jpg",
    width: 1600,
  },
  /** Landscape: two women sparring at a competition, headgear, blue/red mat. */
  sparring: {
    alt: m.photo_alt_sparring,
    height: 1060,
    src: "/placeholder/sparring.jpg",
    width: 1600,
  },
  /** Near-square: woman in black shirt and blue gloves. */
  blueGloves: {
    alt: m.photo_alt_blue_gloves,
    height: 1448,
    src: "/placeholder/blue-gloves.jpg",
    width: 1600,
  },
  /** Wide 16:9: woman in pink gloves throwing a body kick, busy gym. */
  padKick: {
    alt: m.photo_alt_pad_kick,
    height: 900,
    src: "/placeholder/pad-kick.jpg",
    width: 1600,
  },
  /** Landscape: woman in white sports bra, black gloves up. */
  glovesUp: {
    alt: m.photo_alt_gloves_up,
    height: 1068,
    src: "/placeholder/gloves-up.jpg",
    width: 1600,
  },
  /** Landscape: woman in black top and red shorts kicking a heavy bag (a man holds it, partly in frame). */
  floorWork: {
    alt: m.photo_alt_floor_work,
    height: 1048,
    src: "/placeholder/floor-work.jpg",
    width: 1600,
  },
  /** Portrait, bright and green: smiling mum helping her baby walk outdoors. */
  babyHold: {
    alt: m.photo_alt_baby_hold,
    height: 2133,
    src: "/placeholder/baby-hold.jpg",
    width: 1600,
  },
  /** Landscape: someone holding a baby's feet, soft. */
  babyFeet: {
    alt: m.photo_alt_baby_feet,
    height: 1067,
    src: "/placeholder/baby-feet.jpg",
    width: 1600,
  },
  /** Landscape: red and blue boxing gloves, product-style. */
  glovesDetail: {
    alt: m.photo_alt_gloves_detail,
    height: 1067,
    src: "/placeholder/gloves-detail.jpg",
    width: 1600,
  },
  /** Landscape, very dark: two MALE fighters in a lit ring. Avoid on mum-facing designs. */
  ring: { alt: m.photo_alt_ring, height: 1067, src: "/placeholder/ring.jpg", width: 1600 },
  /** Landscape, bright living room: a mum on her back lifting her laughing child on her feet. Strength as play. */
  liftPlay: {
    alt: m.photo_alt_lift_play,
    height: 900,
    src: "/placeholder/lift-play.jpg",
    width: 1600,
  },
  /** Portrait, daylight: three laughing women in gym clothes high-fiving. Community. */
  highFive: {
    alt: m.photo_alt_high_five,
    height: 2400,
    src: "/placeholder/high-five.jpg",
    width: 1600,
  },
  /** Landscape, very light and airy: a smiling mum forehead to forehead with her baby. */
  babyBright: {
    alt: m.photo_alt_baby_bright,
    height: 1067,
    src: "/placeholder/baby-bright.jpg",
    width: 1600,
  },
  /** Portrait, warm and moody: a laughing baby on a smiling mum's shoulder. */
  babyLaugh: {
    alt: m.photo_alt_baby_laugh,
    height: 2400,
    src: "/placeholder/baby-laugh.jpg",
    width: 1600,
  },
} as const satisfies Record<string, Photo>;
