import { bookingConfirmationContent } from "../src/emails";
import type { BookingConfirmationEmailInput } from "../src/emails";
import { EmailDocument } from "../src/layout";
import { SAMPLE_CONFIRMATION } from "../src/samples";

export default function BookingConfirmation(props: BookingConfirmationEmailInput) {
  return <EmailDocument content={bookingConfirmationContent(props)} />;
}

BookingConfirmation.PreviewProps = SAMPLE_CONFIRMATION;
