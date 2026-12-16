import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card";

import { m } from "@/paraglide/messages";

/** Centered card with the wordmark (a link home) that every auth page sits in. */
export function AuthShell(props: { children: ReactNode; description: string; title: string }) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <Link className="mx-auto mb-6 flex w-fit items-center gap-2.5" to="/">
          <img alt="" className="size-8 rounded-lg" height={32} src="/favicon.svg" width={32} />
          <span className="font-display text-2xl font-semibold tracking-tight">{m.app_name()}</span>
        </Link>
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="font-display text-2xl">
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
