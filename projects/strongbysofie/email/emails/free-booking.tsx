import { freeBookingContent } from "../src/emails";
import type { FreeBookingEmailInput } from "../src/emails";
import { EmailDocument } from "../src/layout";
import { SAMPLE_FREE_BOOKING } from "../src/samples";

export default function FreeBooking(props: FreeBookingEmailInput) {
  return <EmailDocument content={freeBookingContent(props)} />;
}

FreeBooking.PreviewProps = SAMPLE_FREE_BOOKING;
