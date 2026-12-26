import { cn } from "@workspace/ui/lib/utils";
import { encode } from "uqr";

import swishLogo from "@/assets/swish-logo.svg";
import swishSymbol from "@/assets/swish-symbol.svg";
import { BUTTON } from "@/components/site-ui";
import { m } from "@/paraglide/messages";

/** White space around the code, in modules, as the QR standard asks. */
const QUIET_ZONE = 4;

/**
 * Opens Swish with everything filled in: a button where there is a finger
 * to press it, a QR code for the phone where there is a mouse or a wide
 * screen (a tablet gets both). CSS alone decides, so the server's HTML is
 * right from the start.
 *
 * The logos are Swish's own files, untouched (https://www.swish.nu/marketing-toolbox/logotype):
 * always on white, with clear space the height of the wordmark around them.
 */
export function SwishPay(props: { link: string }) {
  // Level H: the symbol covers the middle of the code.
  const qr = encode(props.link, { border: QUIET_ZONE, ecc: "H" });
  const middle = qr.size / 2;
  // The symbol is to be 25% of the code's width, and is 72% of its file's.
  const symbolFileWidth = ((qr.size - 2 * QUIET_ZONE) * 0.25) / 0.72;
  return (
    <>
      <a
        className={cn(
          BUTTON,
          "mt-5 hidden w-full gap-3 border-[1.5px] border-black bg-white px-3 text-base tracking-normal text-black normal-case hover:bg-white active:bg-white sm:w-auto pointer-coarse:inline-flex",
        )}
        href={props.link}
      >
        <img alt="" className="h-6 w-auto" height={176} src={swishLogo} width={578} />
        <span className="border-l border-black/25 py-1 pl-3">{m.booking_pay_swish_button()}</span>
      </a>
      <figure className="mt-5 hidden w-60 md:block pointer-fine:block">
        <svg
          aria-label={m.booking_pay_swish_qr()}
          className="block w-full"
          role="img"
          viewBox={`0 0 ${qr.size} ${qr.size}`}
        >
          <rect fill="#fff" height={qr.size} width={qr.size} />
          <path
            className="[shape-rendering:crispEdges]"
            d={qr.data
              .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : "")))
              .join("")}
            fill="#000"
          />
          {/* The file is the symbol on a white rounded square; Swish wants a white circle behind it. */}
          <clipPath id="swish-symbol-circle">
            <circle cx={middle} cy={middle} r={symbolFileWidth / 2} />
          </clipPath>
          <image
            clipPath="url(#swish-symbol-circle)"
            height={symbolFileWidth}
            href={swishSymbol}
            width={symbolFileWidth}
            x={middle - symbolFileWidth / 2}
            y={middle - symbolFileWidth / 2}
          />
        </svg>
        <figcaption className="mt-2 text-[0.9375rem] leading-[1.45]">
          {m.booking_pay_swish_scan()}
        </figcaption>
      </figure>
    </>
  );
}
