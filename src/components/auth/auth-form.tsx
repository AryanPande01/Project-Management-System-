"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Spinner } from "@/components/shared/loading";
import { FieldError } from "@/components/shared/field-error";
import { apiPost, ApiError } from "@/lib/api-client";

/**
 * Shared login/register form. Submits to the auth API, then redirects to the
 * dashboard (or the `next` param). Field errors from the API are surfaced.
 */
export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const params = useSearchParams();
  // Only allow same-site relative paths, never an absolute/protocol-relative URL
  // (prevents an open redirect via ?next=https://evil.com or //evil.com).
  const rawNext = params.get("next") || "/dashboard";
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";
  const [loading, setLoading] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string[]>>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors({});
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const payload = Object.fromEntries(form.entries());

    try {
      await apiPost(`/api/auth/${mode}`, payload);
      toast.success(mode === "login" ? "Welcome back!" : "Account created!");
      // Hard navigation so the server re-reads the new session cookie reliably.
      window.location.assign(next);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.errors) setErrors(err.errors);
        toast.error(err.message);
      } else {
        toast.error("Something went wrong. Please try again.");
      }
      setLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </CardTitle>
        <CardDescription>
          {mode === "login"
            ? "Sign in to your DevHub workspace"
            : "Start managing your projects in minutes"}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={onSubmit} className="space-y-4">
          {mode === "register" && (
            <Field label="Name" name="name" type="text" placeholder="Ada Lovelace" errors={errors.name} autoComplete="name" />
          )}
          <Field label="Email" name="email" type="email" placeholder="you@example.com" errors={errors.email} autoComplete="email" />
          <Field
            label="Password"
            name="password"
            type="password"
            placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
            errors={errors.password}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
          <Button type="submit" className="w-full" disabled={loading}>
            {loading && <Spinner />}
            {mode === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          {mode === "login" ? (
            <>
              Don&apos;t have an account?{" "}
              <Link href="/register" className="font-medium text-primary hover:underline">
                Sign up
              </Link>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <Link href="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </>
          )}
        </p>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  name,
  type,
  placeholder,
  errors,
  autoComplete,
}: {
  label: string;
  name: string;
  type: string;
  placeholder?: string;
  errors?: string[];
  autoComplete?: string;
}) {
  const hasError = Boolean(errors?.length);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={hasError}
        aria-describedby={hasError ? `${name}-error` : undefined}
        required
      />
      <span id={`${name}-error`}>
        <FieldError>{errors?.[0]}</FieldError>
      </span>
    </div>
  );
}
