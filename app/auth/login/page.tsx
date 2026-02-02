"use client";

import { useState, useEffect } from "react";
import { signIn, getProviders } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [providers, setProviders] = useState<Awaited<ReturnType<typeof getProviders>>>(null);

  useEffect(() => {
    getProviders().then(setProviders);
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "", totpCode: "" },
  });

  async function onSubmit(data: LoginInput) {
    setLoading(true);
    try {
      const res = await signIn("credentials", {
        email: data.email,
        password: data.password,
        totpCode: data.totpCode?.replace(/\s/g, "") || undefined,
        redirect: false,
      });
      if (res?.error) {
        toast({ title: "Login failed", description: "Invalid email, password, or authentication code", variant: "destructive" });
        return;
      }
      router.push(callbackUrl);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  const hasGoogle = !!providers?.google;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[linear-gradient(to_bottom_right,hsl(var(--primary)/0.06),transparent_50%)]">
      <Link href="/" className="absolute top-4 left-4 font-semibold text-foreground transition-opacity hover:opacity-80">
        Air Hostess
      </Link>
      <Card className="w-full max-w-md shadow-lg border-0 shadow-primary/5 opacity-0 animate-scale-in animate-fill-forwards transition-all duration-200 hover:shadow-xl hover:shadow-primary/5">
        <CardHeader className="space-y-1 text-center pb-2">
          <CardTitle className="text-2xl">Sign in</CardTitle>
          <CardDescription>Crew scheduling & roster management</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {hasGoogle && (
            <>
              <Button
                variant="outline"
                className="w-full transition-all duration-200 hover:scale-[1.02] hover:shadow-md"
                onClick={() => signIn("google", { callbackUrl })}
                type="button"
              >
                <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                  <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Sign in with Google
              </Button>
              <p className="text-xs text-center text-muted-foreground">
                First time? We&apos;ll create your account automatically.
              </p>
              <div className="relative">
                <span className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </span>
                <span className="relative flex justify-center text-xs uppercase text-muted-foreground bg-card px-2">
                  Or continue with email
                </span>
              </div>
            </>
          )}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="you@airline.com" {...register("email")} className="mt-1" />
              {errors.email && <p className="text-sm text-destructive mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" {...register("password")} className="mt-1" />
              {errors.password && <p className="text-sm text-destructive mt-1">{errors.password.message}</p>}
            </div>
            <div>
              <Label htmlFor="totpCode">Authentication code (if you use Google Authenticator)</Label>
              <Input
                id="totpCode"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                maxLength={6}
                {...register("totpCode")}
                className="mt-1 font-mono tracking-widest"
              />
              <p className="text-xs text-muted-foreground mt-1">Leave blank if you don&apos;t have 2FA enabled.</p>
            </div>
            <div className="flex items-center justify-between">
              <Link href="/auth/forgot" className="text-sm text-primary hover:underline">
                Forgot password?
              </Link>
            </div>
            <Button type="submit" className="w-full transition-all duration-200 hover:scale-[1.02] hover:shadow-md" disabled={loading}>
              {loading ? "Signing in..." : hasGoogle ? "Sign in with email" : "Sign in"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link href="/auth/register" className="text-primary hover:underline">
              Register
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
