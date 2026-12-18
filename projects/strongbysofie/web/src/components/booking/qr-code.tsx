import { encode } from "uqr";

/** Dark modules as one SVG path, one rectangle per horizontal run, in module units. */
function modulePath(data: ReadonlyArray<ReadonlyArray<boolean>>) {
  const runs: Array<string> = [];
  for (const [y, row] of data.entries()) {
    let start = -1;
    for (const [x, dark] of [...row, false].entries()) {
      if (dark && start === -1) {
        start = x;
      } else if (!dark && start !== -1) {
        runs.push(`M${start} ${y}h${x - start}v1h-${x - start}z`);
        start = -1;
      }
    }
  }
  return runs.join("");
}

/**
 * `value` as a QR code, drawn as inline SVG so the server renders it with
 * the page: dark modules on a white quiet zone, whatever the theme.
 */
export function QrCode(props: { className: string; label: string; value: string }) {
  const qr = encode(props.value, { border: 2, ecc: "M" });
  return (
    <svg
      aria-label={props.label}
      className={`${props.className} [shape-rendering:crispEdges]`}
      role="img"
      viewBox={`0 0 ${qr.size} ${qr.size}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect fill="#fff" height={qr.size} width={qr.size} />
      <path d={modulePath(qr.data)} fill="#000" />
    </svg>
  );
}
