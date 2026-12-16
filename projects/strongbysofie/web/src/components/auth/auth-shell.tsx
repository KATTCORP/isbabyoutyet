import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";

import { NoirLogo } from "@/components/designs/noir/noir-ui";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { m } from "@/paraglide/messages";

/** Centered card with the wordmark (a link home) that every auth page sits in. */
export function AuthShell(props: { children: ReactNode; description: string; title: string }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link aria-label={m.app_name()} to="/">
            <NoirLogo className="w-32" />
          </Link>
          <LocaleSwitcher />
        </div>
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="font-display text-3xl uppercase">
              <h1>{props.title}</h1>
            </CardTitle>
            <CardDescription>{props.description}</CardDescription>
          </CardHeader>
          <CardContent>{props.children}</CardContent>
        </Card>
      </div>
    </main>
  );
}

/** A small text link under an auth form ("Already have an account? Sign in"). */
export const authLinkClassName =
  "font-medium text-primary underline underline-offset-4 hover:text-primary/80";
