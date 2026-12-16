"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, getGraphQLErrorCode, getGraphQLErrorMessage } from "@/features/auth/auth-context";
import { loginSchema, type LoginFormValues } from "@/features/auth/schemas";
import { safeCareDestination, pendingCareDestination, clearCareDestination, rememberCareDestination } from "@/lib/auth/care-destination";
import { InlineNotice } from "@/components/ui/inline-notice";

const defaultValues: LoginFormValues = {
  email: "",
  password: "",
};

export function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, user } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);

    try {
      await login({ email: values.email, password: values.password });

      const next = safeCareDestination(searchParams?.get("next")) ?? pendingCareDestination();
      if (next) {
        clearCareDestination();
        router.push(next);
        return;
      }

      router.push("/auth/redirect");
    } catch (error) {
      const code = getGraphQLErrorCode(error);
      if (code === "AUTH_INVALID_CREDENTIALS") {
        setSubmitError(getGraphQLErrorMessage(error, "Incorrect email or password."));
        return;
      }

      if (code === "AUTH_USER_NOT_VERIFIED") {
        const next = safeCareDestination(searchParams?.get("next")) ?? pendingCareDestination();
        if (next) rememberCareDestination(next);
        router.push(
          `/verify-email?email=${encodeURIComponent(values.email)}${next ? `&next=${encodeURIComponent(next)}` : ""}`,
        );
        return;
      }

      if (code === "AUTH_USER_INACTIVE") {
        setSubmitError("This account is inactive.");
        return;
      }

      if (code === "AUTH_ACCOUNT_LOCKED") {
        setSubmitError("This account is locked. Try again later.");
        return;
      }

      setSubmitError(getGraphQLErrorMessage(error, "Unable to sign in right now."));
    }
  });

  return (
    <form className="space-y-5" onSubmit={onSubmit}>
      {user ? <InlineNotice tone="info">Currently signed in as {user.email}. Signing in below will switch this window to another account.</InlineNotice> : null}
      {submitError ? (
        <div className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          {submitError}
        </div>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="email">Email address</Label>
        <Input id="email" type="email" placeholder="name@example.com" {...register("email")} />
        {errors.email?.message ? <p className="text-sm text-danger">{errors.email.message}</p> : null}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="password">Password</Label>
          <Link href="/forgot-password" className="text-xs font-medium text-primary-800 hover:underline">
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            placeholder="Enter your password"
            className="pr-11"
            {...register("password")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-text-muted transition-colors hover:bg-primary-50 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {errors.password?.message ? <p className="text-sm text-danger">{errors.password.message}</p> : null}
      </div>

      <Button type="submit" fullWidth disabled={isSubmitting}>
        {isSubmitting ? "Signing in..." : "Sign in"}
      </Button>

      <p className="text-center text-sm text-text-secondary">
        Patients can sign in through the{" "}
        <a
          href="https://play.google.com/store/apps/details?id=com.najehealth.app"
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-primary-800 hover:underline"
        >
          Naje Health app
        </a>
        .
      </p>
    </form>
  );
}
