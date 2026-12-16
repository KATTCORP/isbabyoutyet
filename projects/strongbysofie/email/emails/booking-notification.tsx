import { bookingNotificationContent } from "../src/emails";
import type { BookingNotificationEmailInput } from "../src/emails";
import { EmailDocument } from "../src/layout";
import { SAMPLE_NOTIFICATION } from "../src/samples";

export default function BookingNotification(props: BookingNotificationEmailInput) {
  return <EmailDocument content={bookingNotificationContent(props)} />;
}

BookingNotification.PreviewProps = SAMPLE_NOTIFICATION;
