"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { APP_NAME } from "@/config/navigation";
import { useAuth } from "./auth-provider";

export function LoginForm() {
  const { status, signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (status === "signed-in") router.replace("/");
  }, [status, router]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch {
      setError("Email or password is incorrect.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex w-full max-w-sm flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-6"
    >
      <div className="flex flex-col gap-1">
        <h1 className="text-title-3-semibold text-text-primary">Sign in to {APP_NAME}</h1>
        <p className="text-body-regular text-text-secondary">Monitor your boxes from anywhere.</p>
      </div>
      <Input label="Email" type="email" autoComplete="email" isRequired value={email} onChange={setEmail} />
      <Input
        label="Password"
        type="password"
        autoComplete="current-password"
        isRequired
        value={password}
        onChange={setPassword}
      />
      {error && (
        <p role="alert" className="text-body-2-regular text-text-error-primary">
          {error}
        </p>
      )}
      <Button type="submit" disabled={submitting}>
        {submitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
