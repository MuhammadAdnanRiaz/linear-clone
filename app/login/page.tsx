import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { LoginButtons } from "./login-buttons";

export default async function LoginPage() {
  const session = await auth();
  if (session) redirect("/");

  return (
    <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center">
      <div className="w-full max-w-sm space-y-8 px-6">
        <div className="space-y-2 text-center">
          <div className="flex items-center justify-center">
            <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
              <span className="text-black font-bold text-lg">L</span>
            </div>
          </div>
          <h1 className="text-2xl font-semibold text-white">Sign in to Linear</h1>
          <p className="text-sm text-neutral-400">
            Continue with your Git provider
          </p>
        </div>

        <LoginButtons />

        <p className="text-center text-xs text-neutral-600">
          By continuing, you agree to our Terms and Privacy Policy.
        </p>
      </div>
    </div>
  );
}
