import { DEMO_COACHES } from "@marvetta/backend/src/seedCredentials";
import { Label } from "@workspace/ui/components/label";
import { NativeSelect, NativeSelectOption } from "@workspace/ui/components/native-select";

import { m } from "@/paraglide/messages";

export type DemoCoach = (typeof DEMO_COACHES)[number];

/**
 * Dev and preview only: a dropdown of the seeded test coaches. Picking one
 * hands it to `onPick` (which fills in the form) and then submits the form
 * the picker sits in. The caller decides whether to render it at all.
 */
export function DemoAccountPicker(props: { onPick: (coach: DemoCoach) => void }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-dashed border-border bg-muted/40 p-3">
      <Label className="text-xs text-muted-foreground" htmlFor="demo-account-picker">
        {m.demo_account_label()}
      </Label>
      <NativeSelect
        className="w-full"
        defaultValue=""
        id="demo-account-picker"
        onChange={(event) => {
          const coach = DEMO_COACHES.find((item) => item.email === event.currentTarget.value);
          if (!coach) {
            return;
          }
          props.onPick(coach);
          event.currentTarget.form?.requestSubmit();
        }}
      >
        <NativeSelectOption disabled value="">
          {m.demo_account_placeholder()}
        </NativeSelectOption>
        {DEMO_COACHES.map((coach) => (
          <NativeSelectOption key={coach.email} value={coach.email}>
            {coach.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}
