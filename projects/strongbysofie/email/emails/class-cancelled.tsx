import { classCancelledContent } from "../src/emails";
import type { ClassCancelledEmailInput } from "../src/emails";
import { EmailDocument } from "../src/layout";
import { SAMPLE_CLASS_CANCELLED } from "../src/samples";

export default function ClassCancelled(props: ClassCancelledEmailInput) {
  return <EmailDocument content={classCancelledContent(props)} />;
}

ClassCancelled.PreviewProps = SAMPLE_CLASS_CANCELLED;
