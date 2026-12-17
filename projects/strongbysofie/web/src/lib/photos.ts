import { m } from "@/paraglide/messages";

/**
 * Sofie's own photos and clips, from her classes at Malmö Muay Thai. The web
 * copies live in `public/photos/` (Git LFS); the files she sent are in
 * `projects/strongbysofie/photos/originals/`. Every design picks by key.
 *
 * Almost all of them are tall phone photos (about 9:16), so a wide slot shows
 * only a band of the picture: each comment says where the people are.
 */
export type Photo = {
  readonly alt: () => string;
  readonly height: number;
  readonly src: string;
  readonly width: number;
};

/** A short, silent clip. `poster` is its first frame, shown while it loads and instead of it under reduced motion. */
export type Reel = {
  readonly label: () => string;
  /**
   * The poster at 18 by 32 pixels as an inline WebP (about 200 bytes), drawn
   * blurred under the clip so the frame has its colours on first paint,
   * before the poster or the clip arrive. Made once from the poster with
   * sharp: `.resize(18, 32).webp({ quality: 40 })`, base64. Remake it when
   * the poster changes.
   */
  readonly placeholder: string;
  readonly poster: Photo;
  readonly src: string;
};

export const photos = {
  /** Mammaträning. Two mums sit on the mat by the mural; one holds a focus mitt, the other hugs her baby, who grabs the mitt. Warm, the best single picture of what the class is. Subjects fill the middle band (y 30-65%); top is wall, bottom is red and blue mat. */
  padsAndBaby: {
    alt: m.photo_alt_pads_and_baby,
    height: 2489,
    src: "/photos/pads-and-baby.webp",
    width: 1400,
  },
  /** Mammaträning. Five babies pull themselves up on two tractor tyres in the foreground (y 42-65%) while their mums stand laughing in the background (y 15-40%). The bottom third is empty blue mat: room for a headline. */
  tyreBabies: {
    alt: m.photo_alt_tyre_babies,
    height: 2489,
    src: "/photos/tyre-babies.webp",
    width: 1400,
  },
  /** Near-duplicate of tyreBabies taken a second later, mums closer and laughing. Never in the same design as tyreBabies. */
  tyreBabiesLaugh: {
    alt: m.photo_alt_tyre_babies_laugh,
    height: 2489,
    src: "/photos/tyre-babies-laugh.webp",
    width: 1400,
  },
  /** The only LANDSCAPE photo (16:9). The babies at the tyres from above, toys on the mat, mums' legs in the background. Babies sit in the upper half (y 25-70%). */
  tyreBabiesWide: {
    alt: m.photo_alt_tyre_babies_wide,
    height: 1125,
    src: "/photos/tyre-babies-wide.webp",
    width: 2000,
  },
  /** Mammaträning. A mum on all fours smiles down at her baby crawling beside her (checked trousers); gear shelves behind. Subjects centre-left, y 38-75%. Top third is ceiling and pipes. */
  crawlTogether: {
    alt: m.photo_alt_crawl_together,
    height: 2489,
    src: "/photos/crawl-together.webp",
    width: 1400,
  },
  /** Mammaträning. A mum stands with dumbbells in a guard, her toddler stands at her feet looking up with a toy; ring ropes behind. Mum's face y 20-30%, toddler y 62-90%, both centred. */
  weightsToddler: {
    alt: m.photo_alt_weights_toddler,
    height: 2489,
    src: "/photos/weights-toddler.webp",
    width: 1400,
  },
  /** Mammaträning. Sofie (back to the camera, club T-shirt) carries a mum's baby on her arm while the mum shadow-boxes at the mirror. Sofie and baby right of centre (x 45-75%, y 20-75%), mum far left. */
  babyOnHip: {
    alt: m.photo_alt_baby_on_hip,
    height: 2056,
    src: "/photos/baby-on-hip.webp",
    width: 1200,
  },
  /** Mammaträning. A mum stands with her baby on her arm, three babies sit at a tyre, and two mums squat with kettlebells behind. Standing mum centre (x 35-65%), babies lower left. */
  babiesWatching: {
    alt: m.photo_alt_babies_watching,
    height: 2075,
    src: "/photos/babies-watching.webp",
    width: 1167,
  },
  /** Mammaträning. Two mums kneel doing pad work with a baby lying on the mat between them. Faces in the upper middle (y 40-60%), baby bottom centre. Soft, close. */
  padsOverBaby: {
    alt: m.photo_alt_pads_over_baby,
    height: 1836,
    src: "/photos/pads-over-baby.webp",
    width: 1200,
  },
  /** Mammaträning. Pad work in the foreground; behind, a mum sits with babies on a play mat by the gear shelves. Shows where the babies are during class. Play mat centre (y 50-65%). */
  playmat: {
    alt: m.photo_alt_playmat,
    height: 2103,
    src: "/photos/playmat.webp",
    width: 1172,
  },
  /** Mammaträning. A mum grins behind her raised boxing gloves; baby toys and a tote bag on the mat behind her. Pure joy. Face at the top (y 3-30%), gloves y 20-50%. */
  glovesGrin: {
    alt: m.photo_alt_gloves_grin,
    height: 2119,
    src: "/photos/gloves-grin.webp",
    width: 1200,
  },
  /** Still life, no people: thai pads, a belly pad and a few baby toys on the blue mat. The whole idea in one picture. Objects centred (y 30-60%). */
  padsAndToys: {
    alt: m.photo_alt_pads_and_toys,
    height: 2047,
    src: "/photos/pads-and-toys.webp",
    width: 1200,
  },
  /** A woman smiles down at the thai pads on her arms. Face upper left (x 20-45%, y 15-35%), pads fill the lower half. */
  smilePads: {
    alt: m.photo_alt_smile_pads,
    height: 2116,
    src: "/photos/smile-pads.webp",
    width: 1200,
  },
  /** Tjejträning. One woman punches a thai pad held by another, by a blue and red heavy bag. Pad holder's face right (x 70%, y 43%). */
  padCross: {
    alt: m.photo_alt_pad_cross,
    height: 2104,
    src: "/photos/pad-cross.webp",
    width: 1200,
  },
  /** Tjejträning. A woman lands a body kick on her partner, both in shin guards; ring and bags behind, warm pink ceiling. Action in the middle band (y 35-65%). */
  bodyKick: {
    alt: m.photo_alt_body_kick,
    height: 2047,
    src: "/photos/body-kick.webp",
    width: 1200,
  },
  /** Tjejträning. Two women face each other with guards up, one smiling. Middle band (y 40-70%), lots of pink ceiling above. */
  guardUp: {
    alt: m.photo_alt_guard_up,
    height: 2058,
    src: "/photos/guard-up.webp",
    width: 1200,
  },
  /** Sofie (left, back to the camera) holds pads for a woman in a white T-shirt in front of the club mural. Both in the upper right half (x 40-90%, y 15-60%); the rest is mat. */
  padsMural: {
    alt: m.photo_alt_pads_mural,
    height: 2054,
    src: "/photos/pads-mural.webp",
    width: 1200,
  },
  /** Wide. Sofie (back to the camera, club T-shirt) holds pads for a woman in guard, mirror and red bag behind, pink ceiling. Figures small in the middle (y 45-70%). */
  padsMirror: {
    alt: m.photo_alt_pads_mirror,
    height: 2098,
    src: "/photos/pads-mirror.webp",
    width: 1200,
  },
  /** Same scene as padsMirror, closer. Never in the same design as padsMirror. Figures y 40-80%. */
  padsMirrorClose: {
    alt: m.photo_alt_pads_mirror_close,
    height: 2012,
    src: "/photos/pads-mirror-close.webp",
    width: 1184,
  },
  /** Tjejträning. Two women in black work a partner drill glove to glove, a third watches behind. Faces at the top (y 12-30%). */
  partnerDrill: {
    alt: m.photo_alt_partner_drill,
    height: 2085,
    src: "/photos/partner-drill.webp",
    width: 1200,
  },
  /** Tjejträning. A woman drives a punch into a red heavy bag that fills the left third of the frame. Her face right of centre (x 60%, y 33%). */
  bagHook: {
    alt: m.photo_alt_bag_hook,
    height: 2088,
    src: "/photos/bag-hook.webp",
    width: 1200,
  },
  /** Sofie alone on the mat, showing an elbow guard; mural and bag far behind. Very tall (9:19.5). Figure centre (y 35-85%). */
  elbowGuard: {
    alt: m.photo_alt_elbow_guard,
    height: 2600,
    src: "/photos/elbow-guard.webp",
    width: 1200,
  },
  /** A short, very wide strip (about 2:1): two women lift weight plates off the mat, faces out of frame. Texture, not a portrait. */
  plates: {
    alt: m.photo_alt_plates,
    height: 647,
    src: "/photos/plates.webp",
    width: 1200,
  },
  /** SOFIE, smiling selfie in the empty gym, the gym keys on her rucksack strap. Friendly; the portrait for 'about Sofie'. Face left (x 10-50%, y 30-50%). Very tall (9:19.5). */
  sofieSelfie: {
    alt: m.photo_alt_sofie_selfie,
    height: 2600,
    src: "/photos/sofie-selfie.webp",
    width: 1200,
  },
  /** SOFIE, eyes over her wrapped fists, leaning on the yellow ring rope. Sharp, shallow depth of field, the most striking portrait. Eyes centre (y 45%), fists y 55-75%. */
  sofieWraps: {
    alt: m.photo_alt_sofie_wraps,
    height: 2075,
    src: "/photos/sofie-wraps.webp",
    width: 1200,
  },
  /** SOFIE in profile, wrapped hands up, leaning on the yellow ring rope. Calmer than sofieWraps. Face upper centre (y 20-35%). */
  sofieRopes: {
    alt: m.photo_alt_sofie_ropes,
    height: 2066,
    src: "/photos/sofie-ropes.webp",
    width: 1200,
  },
  /** Close-up of a hand being wrapped in a black hand wrap over the dark blue mat. Dark, graphic. Hand centre-left (y 40-65%). */
  wrapping: {
    alt: m.photo_alt_wrapping,
    height: 2050,
    src: "/photos/wrapping.webp",
    width: 1200,
  },
  /** Mammaträning. The whole group cheering in front of the MALMÖ mural, babies in arms. Near-square. Faces in the upper two thirds. */
  groupCheer: {
    alt: m.photo_alt_group_cheer,
    height: 1058,
    src: "/photos/group-cheer.webp",
    width: 1080,
  },
  /** First frame of reels.mammatraning (9:16): the group cheer, full height with mat below. */
  reelMammatraningPoster: {
    alt: m.photo_alt_reel_mammatraning_poster,
    height: 960,
    src: "/photos/reel-mammatraning-poster.webp",
    width: 540,
  },
  /** First frame of reels.tjejtraning (9:16): a woman in the gym with the reel's caption over her. */
  reelTjejtraningPoster: {
    alt: m.photo_alt_reel_tjejtraning_poster,
    height: 960,
    src: "/photos/reel-tjejtraning-poster.webp",
    width: 540,
  },
} as const satisfies Record<string, Photo>;

export const reels = {
  /** 19 s montage of a mammaträning class: the group cheer, a mum crawling with her baby, babies at the tyre, pad work, kicks, laughter. Cuts every second or two. */
  mammatraning: {
    label: m.reel_label_mammatraning,
    placeholder:
      "data:image/webp;base64,UklGRswAAABXRUJQVlA4IMAAAABQBQCdASoSACAAPu1gqE4ppSOiMBgMATAdiWYAsO2MbUIq3Ja6VFNE5tmHIFJXnu2vdKAA/SGdGjfisw1RD6Z0lUQUsTxCSUidYtsN4oO60P1qamaYqiGoeAxDDB2BbtmRSczfPtBbKBrlqUDplpgjgKGOgbhlXMt4e8jO2IDO4TALnM85aw0TzmNCnTBiF1LNruAJQu2H0Behlc5Y32oUEa9/iLXJeLu93hqYL3aZpY2unab57cdwjSKcShY4AAA=",
    poster: photos.reelMammatraningPoster,
    src: "/photos/reel-mammatraning.mp4",
  },
  /** 11 s montage of tjejträning with Sofie's own caption burnt into the picture, in English: "be the reason why other women think they can do it too." */
  tjejtraning: {
    label: m.reel_label_tjejtraning,
    placeholder:
      "data:image/webp;base64,UklGRtAAAABXRUJQVlA4IMQAAAAQBgCdASoSACAAPu1ip02ppaMiMAgBMB2JQBYj2k3/wHiXKkvypns0+LzIrHFIeV1ZtmD22WFgXoAA/uLW79s/wSZTiys7uD9MblCOdthKz2GEfwEzVNJ7GrQSr9dO6REDqG/jzZ9wyAP1DTsGuxJ0Q0E3iwPrYQpz2CjmXERmeHmROYm/Hqq8K3R05asPTXJJh3fnhLV+3rfEf96iKtuQzLvqp9qCaunzKxQuFYWgYa6OuBqc0vHTRRuWAMFXCe4cNQAA",
    poster: photos.reelTjejtraningPoster,
    src: "/photos/reel-tjejtraning.mp4",
  },
} as const satisfies Record<string, Reel>;
