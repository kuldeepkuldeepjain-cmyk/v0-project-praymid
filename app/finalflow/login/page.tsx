"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { AlertCircle, Loader2, Lock, Shield, Users } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { FlowChainLogo } from "@/components/flowchain-logo"
import { setAdminAuth } from "@/lib/auth"

export default function AdminLoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleCredentialsSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError("")
    setLoading(true)

    try {
      const response = await fetch("/api/auth/verify-admin-credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })
      const data = await response.json()

      if (!data.success) {
        setError(data.error || "Invalid email or password")
        return
      }

      const loginResponse = await fetch("/api/auth/secure-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          loginType: data.role === "super_admin" ? "superadmin" : data.role === "customer_care" ? "customer-care" : "admin",
        }),
      })
      const loginData = await loginResponse.json()

      if (!loginData.success) {
        setError(loginData.error || "Login failed. Please try again.")
        return
      }

      setAdminAuth(email, email, loginData.role, loginData.permissions)
      router.push(loginData.role === "customer_care" ? "/customer-care/dashboard" : "/finalflow/dashboard")
    } catch (cause) {
      console.error("[v0] Error:", cause)
      setError("We couldn’t verify your sign-in. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="finalflow-workspace flex min-h-dvh items-center justify-center bg-background px-4 py-10 font-sans text-foreground">
      <div className="w-full max-w-md">
        <header className="mb-7 flex flex-col items-center gap-4 text-center">
          <div className="flex items-center gap-3">
            <FlowChainLogo variant="icon" size="xs" showTagline={false} className="size-12 justify-center rounded-xl border border-border bg-card" />
            <div className="text-left">
              <p className="text-base font-bold tracking-[0.12em]">ELITE FUND</p>
              <p className="mt-1 text-xs font-medium uppercase tracking-[0.18em] text-primary">Operations workspace</p>
            </div>
          </div>
          <div className="flex flex-col items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary">
              <Shield aria-hidden="true" className="size-4" /> Staff access
            </span>
            <h1 className="text-balance text-2xl font-semibold tracking-tight">Sign in to operations</h1>
            <p className="max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">Authorized administrators and Customer Care staff can use this secure portal.</p>
          </div>
        </header>

        <Card className="border-border bg-card text-card-foreground shadow-xl">
          <CardHeader>
            <CardTitle className="text-lg">Staff sign in</CardTitle>
            <CardDescription>Use your assigned work email and password.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCredentialsSubmit} aria-busy={loading} className="flex flex-col gap-5">
              <FieldGroup className="gap-4">
                <Field>
                  <FieldLabel htmlFor="email">Email address</FieldLabel>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="name@company.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={loading}
                    required
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? "staff-login-error" : undefined}
                    className="h-11"
                  />
                </Field>

                <Field>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <FieldLabel htmlFor="password">Password</FieldLabel>
                    <button
                      type="button"
                      className="min-h-11 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      disabled={loading}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      disabled={loading}
                      required
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? "staff-login-error" : undefined}
                      className="h-11 pl-10"
                    />
                  </div>
                </Field>
              </FieldGroup>

              {error && (
                <Alert id="staff-login-error" variant="destructive">
                  <AlertCircle aria-hidden="true" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <Button type="submit" className="h-11 w-full" disabled={loading}>
                {loading ? <Loader2 data-icon="inline-start" className="animate-spin" /> : <Users data-icon="inline-start" />}
                {loading ? "Signing in…" : "Sign in"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="mt-5 text-center text-sm leading-relaxed text-muted-foreground">Customer Care staff use this same secure sign-in.</p>
      </div>
    </main>
  )
}
