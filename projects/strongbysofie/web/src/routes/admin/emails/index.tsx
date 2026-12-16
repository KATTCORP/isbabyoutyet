import { createFileRoute } from "@tanstack/react-router";
import { EMAIL_PREVIEW_IDS } from "@strongbysofie/backend/src/emailPreviewCatalog";

import { EmailListView } from "@/components/admin/emails-view";
import { useLocale } from "@/lib/use-locale";
import { m } from "@/paraglide/messages";

export const Route = createFileRoute("/admin/emails/")({
  head: () => ({ meta: [{ title: `${m.admin_emails_title()} · ${m.app_name()}` }] }),
  component: EmailListPage,
});

function EmailListPage() {
  // Re-render on an in-place language switch.
  useLocale();
  return <EmailListView emails={EMAIL_PREVIEW_IDS} />;
}
