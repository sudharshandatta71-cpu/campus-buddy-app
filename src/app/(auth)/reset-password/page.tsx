import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/recovery-forms";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ResetPasswordPage() {
  // Reached through the emailed recovery link, which signs the user in first.
  const user = await requireUser();
  return <ResetPasswordForm email={user.email ?? "your account"} />;
}
