import { Link } from "@tanstack/react-router";
import { buttonVariants } from "@workspace/ui/components/button";

import { EmptyState, PageHeader, TEXT_LINK } from "@/components/admin/admin-ui";
import { BookingRow } from "@/components/admin/booking-row";
import { momentLabel, phoneLabel } from "@/lib/admin-bookings";
import { localized } from "@/lib/course-format";
import type { Customer } from "@/lib/customers";
import { m } from "@/paraglide/messages";
import type { Locale } from "@/paraglide/runtime";

/** "Mammaträning vår, Tjejpasset vår": the courses a customer has booked, each once. */
function coursesBooked(customer: Customer, locale: Locale) {
  const titles = customer.bookings.map((booking) => localized(booking.course.title, locale));
  return [...new Set(titles)].join(", ");
}

function CustomerItem(props: { customer: Customer; locale: Locale }) {
  const customer = props.customer;
  return (
    <li data-customer={customer.email}>
      <details className="group">
        <summary className="block cursor-pointer p-4 hover:bg-card">
          <span className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-semibold">{customer.name}</span>
            <span className="text-sm text-muted-foreground">
              {m.admin_customers_bookings({ count: customer.bookings.length })}
            </span>
          </span>
          <span className="mt-1 block text-sm break-words">
            {m.admin_customers_contact({
              email: customer.email,
              phone: phoneLabel(customer.phone),
            })}
          </span>
          <span className="block text-sm text-muted-foreground">
            {coursesBooked(customer, props.locale)}
          </span>
          <span className="block text-sm text-muted-foreground">
            {m.admin_customers_last_booked({
              when: momentLabel(customer.lastBookedAt, props.locale),
            })}
          </span>
        </summary>
        <div className="border-t border-border bg-card/40 p-4">
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <a className={TEXT_LINK} href={`mailto:${customer.email}`}>
              {m.admin_customers_email()}
            </a>
            <a className={TEXT_LINK} href={`tel:${customer.phone}`}>
              {m.admin_customers_call()}
            </a>
          </p>
          <ul className="mt-3 divide-y divide-border rounded-lg border border-border">
            {customer.bookings.map((booking) => (
              <BookingRow booking={booking} key={booking.id} locale={props.locale} />
            ))}
          </ul>
        </div>
      </details>
    </li>
  );
}

/**
 * Everyone who has booked, one row per email address, the latest first:
 * name, email, phone, how many bookings and which courses, and when they
 * last booked. Opening one shows their bookings, each leading to its card
 * on the course's page. No personnummer and no address here.
 *
 * @internal Exported for tests.
 */
export function CustomersView(props: { customers: ReadonlyArray<Customer>; locale: Locale }) {
  return (
    <section className="space-y-6">
      <PageHeader
        actions={null}
        intro={props.customers.length === 0 ? null : m.admin_customers_intro()}
        title={m.admin_customers_title()}
      />
      {props.customers.length === 0 ? (
        <EmptyState body={m.admin_customers_empty_body()} title={m.admin_customers_empty()}>
          <Link
            className={buttonVariants({ className: "h-11", variant: "secondary" })}
            to="/admin/courses"
          >
            {m.admin_bookings_empty_courses()}
          </Link>
          <Link className={TEXT_LINK} to="/">
            {m.admin_bookings_empty_site()}
          </Link>
        </EmptyState>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {props.customers.map((customer) => (
            <CustomerItem customer={customer} key={customer.email} locale={props.locale} />
          ))}
        </ul>
      )}
    </section>
  );
}
