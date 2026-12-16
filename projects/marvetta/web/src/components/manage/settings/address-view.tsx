import { buttonVariants } from "@workspace/ui/components/button";
import { cn } from "cn";
import { ArrowUpRightIcon, CornerDownRightIcon, InfoIcon } from "lucide-react";

import { HandleForm } from "@/components/manage/handle-form";
import type { HandleCheck } from "@/components/manage/handle-form";
import { SettingsSection } from "@/components/manage/settings/settings-ui";
import type { StudioSettings } from "@/components/manage/settings/settings-ui";
import { siteHost, studioPageAddress, studioPagePath } from "@/lib/site";
import { m } from "@/paraglide/messages";
import { getLocale } from "@/paraglide/runtime";

function formatSince(opts: { at: number; timeZone: string }): string {
  return new Intl.DateTimeFormat(getLocale(), {
    day: "numeric",
    month: "short",
    timeZone: opts.timeZone,
    year: "numeric",
  }).format(opts.at);
}

/**
 * Settings → Address: where the page lives, claiming or changing the
 * handle with a live availability check, and every earlier name (they
 * redirect, and stay the studio's).
 *
 * @internal
 */
export function AddressView(props: {
  check: HandleCheck;
  checkedHandle: string;
  onClaim: (handle: string) => Promise<void>;
  onHandleChange: (handle: string) => void;
  settings: StudioSettings;
}) {
  const studio = props.settings.studio;
  const history = props.settings.handles.toSorted((a, b) => b.createdAt - a.createdAt);
  const claimed = studio.handle !== null;

  return (
    <div className="flex flex-col">
      <SettingsSection
        description={m.settings_address_description()}
        title={m.settings_address_title()}
      >
        <div className="flex flex-col gap-4 rounded-xl bg-studio-soft px-5 py-4 text-studio-ink sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xs font-semibold tracking-wide uppercase opacity-75">
              {m.settings_address_current()}
            </span>
            <span className="truncate font-display text-2xl font-semibold tracking-tight">
              <span className="opacity-60">{siteHost}/</span>
              {props.settings.slug}
            </span>
          </div>
          <a
            className={cn(
              buttonVariants({ variant: "outline" }),
              "shrink-0 self-start border-studio/30 bg-background/70 sm:self-auto",
            )}
            href={studioPagePath(props.settings.slug)}
            rel="noreferrer"
            target="_blank"
          >
            {m.settings_address_open()}
            <ArrowUpRightIcon />
          </a>
        </div>
        {claimed ? (
          <p className="text-sm text-muted-foreground">
            {m.settings_address_placeholder({
              address: studioPageAddress(studio.placeholderId),
            })}
          </p>
        ) : null}
      </SettingsSection>

      <SettingsSection
        description={m.settings_address_name_tip()}
        title={claimed ? m.settings_address_rename_title() : m.settings_address_claim_title()}
      >
        <HandleForm
          check={props.check}
          checkedHandle={props.checkedHandle}
          current={studio.handle}
          onChange={props.onHandleChange}
          onSubmit={props.onClaim}
          submitLabel={claimed ? m.settings_address_rename() : m.settings_address_claim()}
        />
        <p className="flex gap-2 rounded-xl border border-border/70 bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
          <InfoIcon className="mt-0.5 size-4 shrink-0" />
          {m.settings_address_redirect_note()}
        </p>
      </SettingsSection>

      {history.length > 1 ? (
        <SettingsSection description={null} title={m.settings_address_history_title()}>
          <ul className="flex flex-col divide-y divide-border/60">
            {history.map((row) => (
              <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0" key={row.handle}>
                <CornerDownRightIcon
                  className={cn(
                    "size-4 shrink-0",
                    row.isCurrent ? "text-studio" : "text-muted-foreground/60",
                  )}
                />
                <span className="flex min-w-0 flex-col">
                  <span
                    className={cn(
                      "truncate font-medium",
                      !row.isCurrent && "text-muted-foreground",
                    )}
                  >
                    {studioPageAddress(row.handle)}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {m.settings_address_since({
                      date: formatSince({ at: row.createdAt, timeZone: studio.timeZone }),
                    })}
                  </span>
                </span>
                <span
                  className={cn(
                    "ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs font-medium",
                    row.isCurrent
                      ? "bg-studio-soft text-studio-ink"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {row.isCurrent
                    ? m.settings_address_history_current()
                    : m.settings_address_history_redirects()}
                </span>
              </li>
            ))}
          </ul>
        </SettingsSection>
      ) : null}
    </div>
  );
}
