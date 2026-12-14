import type { CourseStatus } from "@strongbysofie/backend/src/courseRules";
import { Badge } from "@workspace/ui/components/badge";
import type { ComponentProps } from "react";

import { m } from "@/paraglide/messages";

const statusLabels = {
  closed: m.admin_status_closed,
  draft: m.admin_status_draft,
  full: m.admin_status_full,
  open: m.admin_status_open,
} as const satisfies Record<CourseStatus, () => string>;

/** A course status as admins read it: "Utkast", "Öppen", "Fullbokad", "Avslutad". */
export function courseStatusAdminLabel(status: CourseStatus) {
  return statusLabels[status]();
}

const statusVariants = {
  closed: "outline",
  draft: "secondary",
  full: "destructive",
  open: "default",
} as const satisfies Record<CourseStatus, ComponentProps<typeof Badge>["variant"]>;

/** The status of a course in the admin list. */
export function CourseStatusBadge(props: { status: CourseStatus }) {
  return (
    <Badge variant={statusVariants[props.status]}>{courseStatusAdminLabel(props.status)}</Badge>
  );
}
