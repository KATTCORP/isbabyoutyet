import { receiptContent } from "../src/emails";
import type { ReceiptEmailInput } from "../src/emails";
import { EmailDocument } from "../src/layout";
import { SAMPLE_RECEIPT } from "../src/samples";

export default function Receipt(props: ReceiptEmailInput) {
  return <EmailDocument content={receiptContent(props)} />;
}

Receipt.PreviewProps = SAMPLE_RECEIPT;
