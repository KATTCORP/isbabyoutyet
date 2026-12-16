import type { CourseStatus } from "@strongbysofie/backend/src/courseRules";
import { Badge } from "@workspace/ui/components/badge";
import type { ComponentProps } from "react";

import type { CourseGroup } from "@/lib/admin-courses";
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

const groupLabels = {
  draft: m.admin_status_draft,
  full: m.admin_status_full,
  open: m.admin_status_open,
  past: m.admin_status_closed,
} as const satisfies Record<CourseGroup, () => string>;

const groupVariants = {
  draft: "default",
  full: "outline",
  open: "secondary",
  past: "outline",
} as const satisfies Record<CourseGroup, ComponentProps<typeof Badge>["variant"]>;

/**
 * Where a course stands in the admin list: "Utkast", "Öppen för bokning",
 * or the reason it is greyed out, "Fullbokad" or "Avslutad".
 */
export function CourseGroupBadge(props: { group: CourseGroup }) {
  return <Badge variant={groupVariants[props.group]}>{groupLabels[props.group]()}</Badge>;
}
