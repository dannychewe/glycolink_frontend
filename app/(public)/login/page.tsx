import { AuthCard } from "@/features/auth/components/auth-card";
import { AuthForm } from "@/features/auth/components/auth-form";
import { PublicOnly } from "@/features/auth/components/public-only";
import { PatientAppNotice } from "@/features/auth/components/patient-app-notice";

type LoginPageProps = {
  searchParams: Promise<{ reason?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { reason } = await searchParams;

  const notice =
    reason === "session_expired"
      ? "Your session has expired. Please log in again."
      : undefined;

  return (
    <PublicOnly allowAccountSwitch>
      <AuthCard
        title="Welcome back"
        notice={notice}
      >
        <PatientAppNotice />
        <AuthForm />
      </AuthCard>
    </PublicOnly>
  );
}
