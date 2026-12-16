import { passwordResetContent } from "../src/emails";
import type { PasswordResetEmailInput } from "../src/emails";
import { EmailDocument } from "../src/layout";
import { SAMPLE_PASSWORD_RESET } from "../src/samples";

export default function PasswordReset(props: PasswordResetEmailInput) {
  return <EmailDocument content={passwordResetContent(props)} />;
}

PasswordReset.PreviewProps = SAMPLE_PASSWORD_RESET;
