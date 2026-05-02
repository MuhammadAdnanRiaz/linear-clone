import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { OnboardingForm } from "./onboarding-form";

export default async function OnboardingPage() {
  const session = await auth();
  if (!session) redirect("/login");

  return (
    <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center">
      <div className="w-full max-w-md space-y-8 px-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold text-white">Create your workspace</h1>
          <p className="text-sm text-neutral-400">
            Set up a team to get started
          </p>
        </div>
        <OnboardingForm />
      </div>
    </div>
  );
}
