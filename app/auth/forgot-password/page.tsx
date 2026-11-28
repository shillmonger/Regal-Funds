"use client";

import Link from "next/link";
import Footer from "@/components/ui/footer";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner"; // ✅ Import Sonner

// Theme Constants
const primary = "#448D96";       // Emerald green
const primaryDarker = "#3a7d85"; // Darker Emerald for hover
const bgLight = "bg-white dark:bg-gray-950"; // Page background
const cardBg = "bg-white dark:bg-gray-900";  // Card background
const textDark = "text-gray-900 dark:text-gray-100";
const textMedium = "text-gray-600 dark:text-gray-300";
const textLabel = "text-gray-700 dark:text-gray-200";
const textLight = "text-gray-500 dark:text-gray-400";
const inputBg = "bg-gray-50 dark:bg-gray-800";
const inputBorder = "border-gray-200 dark:border-gray-700";
const focusBorder = "focus:border-emerald-500 dark:focus:border-emerald-400";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [form, setForm] = useState({ email: "", code: "" });
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Allow only numbers for code and max length 6
    if (e.target.id === "code") {
      const value = e.target.value.replace(/\D/g, "").slice(0, 6);
      setForm({ ...form, code: value });
    } else {
      setForm({ ...form, [e.target.id]: e.target.value });
    }
  };

  // Step 1: send reset code via email
  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Failed to send code. Try again.");
        return;
      }

      toast.success("Check your email for the 6-digit code");
      setStep("code");
    } catch {
      toast.error("Failed to send code. Try again.");
    } finally {
      setLoading(false);
    }
  };

  // Step 2: verify code, then continue to reset password
  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("/api/auth/verify-reset-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: form.email, code: form.code }),
      });
      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Invalid code. Try again.");
        return;
      }

      toast.success("Code verified! Redirecting...");
      router.push(
        `/auth/reset-password?email=${encodeURIComponent(form.email)}&code=${encodeURIComponent(form.code)}`
      );
    } catch {
      toast.error("Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Applied dark mode background */}
      <div className={`flex min-h-screen items-center justify-center ${bgLight} px-4 py-8`}>
        <div className="w-full max-w-md">

          {/* Applied dark mode card background and border */}
          <Card className={`${cardBg} shadow-lg border-gray-100 dark:border-gray-800`}>
            <CardHeader className="pb-6">
              {/* Applied dark mode text color for title */}
              <CardTitle className={`text-center text-2xl font-bold ${textDark}`}>
                {step === "email" ? "Forgot Password" : "Enter 6-Digit Code"}
              </CardTitle>
              {/* Applied dark mode text color for description */}
              <p className={`text-center ${textMedium} text-sm mt-2`}>
                {step === "email"
                  ? "Enter your email to receive a 6-digit verification code."
                  : "Enter the code sent to your email to reset your password."}
              </p>
            </CardHeader>

            <CardContent className="space-y-5">
              {step === "email" ? (
                <form className="space-y-5" onSubmit={handleEmailSubmit}>
                  <div>
                    {/* Applied dark mode label text color */}
                    <Label
                      htmlFor="email"
                      className={`text-sm font-medium ${textLabel}`}
                    >
                      Email
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="your@email.com"
                      // Applied dark mode input styles
                      className={`mt-1 h-11 ${inputBg} ${inputBorder} ${focusBorder} ${textDark} placeholder:text-gray-400 dark:placeholder:text-gray-500`}
                      required
                      onChange={handleChange}
                      value={form.email}
                    />
                  </div>

                  <Button
                    type="submit"
                    // Applied theme colors
  className="w-full h-11 bg-emerald-500 hover:bg-emerald-600 text-white font-medium cursor-pointer"
                    disabled={loading}
                  >
                    {loading ? "Sending code..." : "Send Code"}
                  </Button>
                </form>
              ) : (
                <form className="space-y-5" onSubmit={handleCodeSubmit}>
                  <div>
                    {/* Applied dark mode label text color */}
                    <Label
                      htmlFor="code"
                      className={`text-sm font-medium ${textLabel}`}
                    >
                      6-Digit Code
                    </Label>
                    <Input
                      id="code"
                      type="text"
                      placeholder="Enter code"
                      maxLength={6}
                      inputMode="numeric"
                      pattern="\d{6}"
                      // Applied dark mode input styles
                      className={`mt-1 h-11 ${inputBg} ${inputBorder} ${focusBorder} ${textDark} placeholder:text-gray-400 dark:placeholder:text-gray-500`}
                      required
                      onChange={handleChange}
                      value={form.code}
                    />
                  </div>

                  <Button
                    type="submit"
                    // Applied theme colors
  className="w-full h-11 bg-emerald-500 hover:bg-emerald-600 text-white font-medium cursor-pointer"
                    disabled={loading}
                  >
                    {loading ? "Verifying..." : "Verify Code"}
                  </Button>
                </form>
              )}

              {/* Applied dark mode text color and link theme color */}
              <p className={`text-sm text-center ${textMedium} mt-6`}>
                Remembered your password?{" "}
                <Link
                  href="/auth/login"
                  className={`text-blue-600 dark:text-blue-400 hover:text-[${primary}] hover:underline font-medium`}
                >
                  Login
                </Link>
              </p>
            </CardContent>
          </Card>

          {/* Footer */}
          <div className="mt-6 text-center space-y-2">
            {/* Applied dark mode text color */}
            <p className={`text-xs ${textLight}`}>
              By using this platform, you agree to our Terms of Service and
              Privacy Policy.
            </p>
            {/* Applied dark mode text color */}
            <p className={`text-xs ${textLight}`}>
              All activities are logged for educational and security purposes.
            </p>
          </div>
        </div>
      </div>
      {/* importing footer from component */}
      <Footer />
    </div>
  );
}