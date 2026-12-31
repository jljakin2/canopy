"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import type { AuthState } from "@/lib/auth/actions";

type Action = (state: AuthState, formData: FormData) => Promise<AuthState>;

const copy = {
  "sign-in": {
    heading: "Sign in to Canopy",
    submit: "Sign in",
    working: "Signing in",
    prompt: "No account?",
    switchLabel: "Create one",
    switchHref: "/sign-up",
    passwordAutoComplete: "current-password",
  },
  "sign-up": {
    heading: "Create your account",
    submit: "Create account",
    working: "Creating your account",
    prompt: "Have an account?",
    switchLabel: "Sign in",
    switchHref: "/sign-in",
    passwordAutoComplete: "new-password",
  },
} as const;

export function AuthForm({
  mode,
  action,
  notice,
}: {
  mode: keyof typeof copy;
  action: Action;
  notice?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  // A field left empty or an email that is not one, caught before anything is sent.
  const [missing, setMissing] = useState<string | null>(null);
  const problemId = useId();
  const text = copy[mode];

  if (state.checkEmail) {
    return (
      <AuthFrame heading="Check your email">
        <p className="text-body text-pretty text-muted-foreground">
          Open the link sent to{" "}
          <span className="font-medium wrap-anywhere text-foreground">{state.checkEmail}</span> to finish making your
          account. Open it in this browser.
        </p>
        <p className="text-ui text-pretty text-muted-foreground">
          Nothing after a few minutes? Look in your spam folder. If you already have an account with this address, no
          email is sent: sign in instead.
        </p>
        <Link href="/sign-in" className={buttonVariants({ variant: "outline", size: "tap", className: "w-full" })}>
          Go to sign in
        </Link>
      </AuthFrame>
    );
  }

  const problem = missing ?? state.error;

  return (
    <AuthFrame heading={text.heading}>
      <form
        action={formAction}
        aria-busy={pending}
        // The browser's own bubble is turned off: what is missing is said in the line under the fields.
        noValidate
        onSubmit={(event) => {
          const wrong = [...event.currentTarget.querySelectorAll("input")].find((input) => !input.validity.valid);
          setMissing(wrong ? missingWords(wrong) : null);
          if (!wrong) return;
          event.preventDefault();
          wrong.focus();
        }}
        className="flex w-full flex-col gap-step-4"
      >
        <FieldGroup className="gap-step-4">
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              defaultValue={state.email}
              aria-describedby={problemId}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete={text.passwordAutoComplete}
              aria-describedby={problemId}
              required
            />
          </Field>
        </FieldGroup>
        {/* The line is always there, so what went wrong is said without moving the button. */}
        <div id={problemId} className="min-h-5">
          {problem ? <FormAlert>{problem}</FormAlert> : notice}
        </div>
        <Button type="submit" size="tap" disabled={pending} className="w-full">
          {pending && <Spinner data-icon="inline-start" />}
          {pending ? text.working : text.submit}
        </Button>
      </form>
      <p className="text-ui text-muted-foreground">
        {text.prompt}{" "}
        <Link
          href={text.switchHref}
          className="rounded-sm font-medium text-foreground underline underline-offset-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {text.switchLabel}
        </Link>
      </p>
    </AuthFrame>
  );
}

function missingWords(input: HTMLInputElement) {
  if (input.name === "password") return "Enter your password.";
  return input.validity.valueMissing ? "Enter your email." : "Enter a whole email address, like name@example.com.";
}

/** What went wrong, in words, under the fields it is about. */
export function FormAlert({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="text-ui text-pretty text-destructive">
      {children}
    </p>
  );
}

/** One quiet column. It starts a fixed way down, so nothing moves when a line is added. */
function AuthFrame({ heading, children }: { heading: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-88 flex-1 flex-col gap-step-5 px-step-4 pt-[18vh] pb-step-6">
      <div className="flex flex-col gap-step-2">
        <p className="text-ui font-medium text-muted-foreground">Canopy</p>
        <h1 className="text-title text-balance">{heading}</h1>
      </div>
      {children}
    </main>
  );
}
