import { DEFAULT_PAYMENT_TERMS_DAYS } from "@strongbysofie/backend/src/payment";
import { checkSeller } from "@strongbysofie/backend/src/seller";
import type { Seller, SellerProblem } from "@strongbysofie/backend/src/seller";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@workspace/ui/components/form";
import { Input } from "@workspace/ui/components/input";
import { Textarea } from "@workspace/ui/components/textarea";
import { useFormState, useWatch } from "react-hook-form";
import type { Control } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { PageHeader } from "@/components/admin/admin-ui";
import { Form, SubmitButton, useStandardForm } from "@workspace/ui-patterns/form";
import { TestDataButton } from "@/components/test-data-button";
import { sellerProblems } from "@/lib/admin-errors";
import { loadTestData } from "@/lib/load-test-data";
import { m } from "@/paraglide/messages";

/** The seller details as the inputs hold them. */
type SellerFormValues = {
  /** One line per row: street, then postcode and town. */
  address: string;
  approvedForFSkatt: boolean;
  /** Empty when she doesn't take bankgiro. */
  bankgiro: string;
  name: string;
  organisationNumber: string;
  /** Empty when she doesn't take Swish. */
  swish: string;
  /** Whole days; as typed. */
  termsDays: string;
  /** In percent; only asked when registered for VAT. */
  vatRate: string;
  vatRegistered: boolean;
};

type SellerFormControl = Control<SellerFormValues, unknown, Seller>;

/** The saved details, or an empty form: approved for F-skatt and no VAT is how most sole traders start. */
function sellerFormValues(seller: Seller | null): SellerFormValues {
  if (seller === null) {
    return {
      address: "",
      approvedForFSkatt: true,
      bankgiro: "",
      name: "",
      organisationNumber: "",
      swish: "",
      termsDays: String(DEFAULT_PAYMENT_TERMS_DAYS),
      vatRate: "",
      vatRegistered: false,
    };
  }
  return {
    address: seller.addressLines.join("\n"),
    approvedForFSkatt: seller.approvedForFSkatt,
    bankgiro: seller.payment.bankgiro ?? "",
    name: seller.name,
    organisationNumber: seller.organisationNumber,
    swish: seller.payment.swish ?? "",
    termsDays: String(seller.payment.termsDays),
    vatRate: seller.vat.registered ? String(seller.vat.ratePercent) : "",
    vatRegistered: seller.vat.registered,
  };
}

const problemFields = {
  ADDRESS_MISSING: { field: "address", message: m.admin_settings_problem_address },
  BANKGIRO_INVALID: { field: "bankgiro", message: m.admin_settings_problem_bankgiro },
  NAME_MISSING: { field: "name", message: m.admin_settings_problem_name },
  ORGANISATION_NUMBER_INVALID: {
    field: "organisationNumber",
    message: m.admin_settings_problem_organisation_number,
  },
  PAYMENT_TERMS_INVALID: { field: "termsDays", message: m.admin_settings_problem_terms },
  SWISH_INVALID: { field: "swish", message: m.admin_settings_problem_swish },
  VAT_RATE_INVALID: { field: "vatRate", message: m.admin_settings_problem_vat_rate },
} as const satisfies Record<
  SellerProblem,
  { field: keyof SellerFormValues; message: () => string }
>;

/** The seller the inputs describe, as `settings.saveSeller` takes it. */
function sellerFrom(values: SellerFormValues): Seller {
  return {
    addressLines: values.address.split("\n"),
    approvedForFSkatt: values.approvedForFSkatt,
    name: values.name,
    organisationNumber: values.organisationNumber,
    payment: {
      bankgiro: values.bankgiro,
      swish: values.swish,
      // Empty or not a number is `NaN`, which the check refuses.
      termsDays: values.termsDays.trim() === "" ? Number.NaN : Number(values.termsDays.trim()),
    },
    vat: values.vatRegistered
      ? { ratePercent: Number(values.vatRate.trim().replace(",", ".")), registered: true }
      : { registered: false },
  };
}

/** The backend's own `checkSeller` decides what is valid, each problem on its input. */
function sellerFormSchema(): z.ZodType<Seller, SellerFormValues> {
  return z.custom<SellerFormValues>().transform((values, ctx): Seller => {
    const check = checkSeller(sellerFrom(values));
    if (check.ok) {
      return check.seller;
    }
    for (const problem of check.problems) {
      const where = problemFields[problem];
      ctx.addIssue({ code: "custom", message: where.message(), path: [where.field] });
    }
    return z.NEVER;
  });
}

function CheckboxField(props: {
  control: SellerFormControl;
  hint: string;
  label: string;
  name: "approvedForFSkatt" | "vatRegistered";
}) {
  return (
    <FormField
      control={props.control}
      name={props.name}
      render={(field) => (
        <FormItem>
          <label className="flex cursor-pointer items-start gap-3">
            <FormControl>
              <input
                checked={field.field.value}
                className="mt-1 size-5 shrink-0 accent-blush"
                name={field.field.name}
                onBlur={field.field.onBlur}
                onChange={(event) => {
                  field.field.onChange(event.target.checked);
                }}
                ref={field.field.ref}
                type="checkbox"
              />
            </FormControl>
            <span>
              <span className="block font-semibold">{props.label}</span>
              <span className="block text-sm text-muted-foreground">{props.hint}</span>
            </span>
          </label>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** The VAT rate, asked only of a seller who is registered for VAT. */
function VatRateField(props: { control: SellerFormControl }) {
  const registered = useWatch({ control: props.control, name: "vatRegistered" });
  if (!registered) {
    return null;
  }
  return (
    <FormField
      control={props.control}
      name="vatRate"
      render={(field) => (
        <FormItem>
          <FormLabel>{m.admin_settings_vat_rate()}</FormLabel>
          <FormControl>
            <Input
              className="h-11 max-w-40 text-base md:text-base"
              inputMode="decimal"
              {...field.field}
            />
          </FormControl>
          <FormDescription>{m.admin_settings_vat_rate_hint()}</FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** One line of the payment details: a label, the input, a hint and what is wrong with it. */
function PaymentField(props: {
  control: SellerFormControl;
  hint: string;
  inputMode: "decimal" | "numeric" | "tel";
  label: string;
  name: "bankgiro" | "swish" | "termsDays";
  placeholder: string;
}) {
  return (
    <FormField
      control={props.control}
      name={props.name}
      render={(field) => (
        <FormItem>
          <FormLabel>{props.label}</FormLabel>
          <FormControl>
            <Input
              autoComplete="off"
              className="h-11 max-w-60 text-base md:text-base"
              inputMode={props.inputMode}
              placeholder={props.placeholder}
              {...field.field}
            />
          </FormControl>
          <FormDescription>{props.hint}</FormDescription>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** Where participants pay, and how soon: what the confirmation email and the booking's page say. */
function PaymentFields(props: { control: SellerFormControl }) {
  return (
    <div className="space-y-5" data-payment-settings="">
      <h2 className="font-display text-2xl uppercase">{m.admin_settings_payment()}</h2>
      <p className="text-muted-foreground">{m.admin_settings_payment_intro()}</p>
      <PaymentField
        control={props.control}
        hint={m.admin_settings_bankgiro_hint()}
        inputMode="numeric"
        label={m.admin_settings_bankgiro()}
        name="bankgiro"
        placeholder={m.admin_settings_bankgiro_placeholder()}
      />
      <PaymentField
        control={props.control}
        hint={m.admin_settings_swish_hint()}
        inputMode="tel"
        label={m.admin_settings_swish()}
        name="swish"
        placeholder={m.admin_settings_swish_placeholder()}
      />
      <PaymentField
        control={props.control}
        hint={m.admin_settings_terms_hint()}
        inputMode="numeric"
        label={m.admin_settings_terms()}
        name="termsDays"
        placeholder={String(DEFAULT_PAYMENT_TERMS_DAYS)}
      />
    </div>
  );
}

function SaveProblem(props: { control: SellerFormControl }) {
  const formState = useFormState({ control: props.control });
  const message = formState.errors.root?.message;
  if (!message) {
    return null;
  }
  return (
    <p
      className="rounded-lg border border-destructive/60 bg-destructive/10 p-4 text-sm"
      role="alert"
    >
      {message}
    </p>
  );
}

/**
 * The seller details every receipt prints: name, organisation number,
 * address, F-skatt and VAT; and where participants pay (bankgiro, Swish)
 * and how soon, which the confirmation email and the booking's page say. Until they are saved no booking can be marked
 * paid, which the page says first. Checked with the backend's own
 * `checkSeller`; what `settings.saveSeller` still refuses lands on the
 * input it is about.
 *
 * @internal Exported for tests.
 */
export function SettingsView(props: {
  onSave: (seller: Seller) => Promise<void>;
  /** `null` until the details have been saved once. */
  seller: Seller | null;
  /** Offer the "fill in test data" button: local dev and previews only (`hasDemoLogin`). */
  testData: boolean;
}) {
  const form = useStandardForm({
    defaultValues: sellerFormValues(props.seller),
    schema: sellerFormSchema(),
  });
  const control = form.control;
  return (
    <section className="max-w-2xl space-y-6">
      <PageHeader
        actions={null}
        intro={m.admin_settings_intro()}
        title={m.admin_settings_title()}
      />
      {props.seller === null ? (
        <p
          className="rounded-lg border border-primary/60 bg-primary/10 p-4"
          data-seller-missing=""
          role="note"
        >
          {m.admin_settings_missing()}
        </p>
      ) : null}
      <Form
        confirm={null}
        form={form}
        // Edits the saved seller details: leaving with edits asks.
        guard="prompt"
        handleSubmit={async (seller) => {
          await props.onSave(seller).then(
            () => {
              toast.success(m.admin_settings_saved());
            },
            (error) => {
              const problems = sellerProblems(error);
              if (problems === null) {
                form.setError("root", { message: m.admin_settings_save_failed(), type: "server" });
                return;
              }
              for (const [index, problem] of problems.entries()) {
                const where = problemFields[problem];
                form.setError(
                  where.field,
                  { message: where.message(), type: "server" },
                  { shouldFocus: index === 0 },
                );
              }
            },
          );
        }}
      >
        <div className="space-y-5">
          <h2 className="font-display text-2xl uppercase">{m.admin_settings_seller()}</h2>
          {props.testData ? (
            <TestDataButton
              hint={m.test_data_hint()}
              onFill={() => {
                // Loaded on the press, so production never fetches the test data.
                void loadTestData().then((testData) => {
                  form.reset(sellerFormValues(testData.TEST_SELLER), { keepDefaultValues: true });
                });
              }}
            />
          ) : null}
          <FormField
            control={control}
            name="name"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.admin_settings_name()}</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="name"
                    className="h-11 text-base md:text-base"
                    {...field.field}
                  />
                </FormControl>
                <FormDescription>{m.admin_settings_name_hint()}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="organisationNumber"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.admin_settings_organisation_number()}</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="off"
                    className="h-11 text-base md:text-base"
                    inputMode="numeric"
                    placeholder={m.admin_settings_organisation_number_placeholder()}
                    {...field.field}
                  />
                </FormControl>
                <FormDescription>{m.admin_settings_organisation_number_hint()}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name="address"
            render={(field) => (
              <FormItem>
                <FormLabel>{m.admin_settings_address()}</FormLabel>
                <FormControl>
                  <Textarea
                    autoComplete="street-address"
                    className="text-base md:text-base"
                    rows={3}
                    {...field.field}
                  />
                </FormControl>
                <FormDescription>{m.admin_settings_address_hint()}</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <CheckboxField
            control={control}
            hint={m.admin_settings_f_skatt_hint()}
            label={m.admin_settings_f_skatt()}
            name="approvedForFSkatt"
          />
          <CheckboxField
            control={control}
            hint={m.admin_settings_vat_hint()}
            label={m.admin_settings_vat()}
            name="vatRegistered"
          />
          <VatRateField control={control} />
          <PaymentFields control={control} />
          <SaveProblem control={control} />
          <SubmitButton className="h-12 px-8 text-base" size="lg">
            {m.admin_settings_save()}
          </SubmitButton>
        </div>
      </Form>
    </section>
  );
}
