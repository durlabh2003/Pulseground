import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { signupUser } from "@/lib/server-actions";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/signup")({
  component: Signup,
});

function Signup() {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPending, setIsPending] = useState(false);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !companyName.trim() || !email.trim() || !password.trim()) {
      toast.error("Please fill in all fields.");
      return;
    }

    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }

    setIsPending(true);
    try {
      const res = await signupUser({
        email: email.trim(),
        password: password.trim(),
        fullName: fullName.trim(),
        companyName: companyName.trim(),
      });
      if (res?.session) {
        // Save Supabase access token in cookie (Secure only on HTTPS to prevent localhost blocks)
        const isSecure = window.location.protocol === "https:";
        document.cookie = `sb-access-token=${res.session.access_token}; path=/; max-age=${res.session.expires_in}; SameSite=Lax;${isSecure ? " Secure;" : ""}`;
        toast.success("Account created successfully!");
        navigate({ to: "/" });
      } else {
        toast.info("Please check your email to confirm your subscription!");
        navigate({ to: "/login" });
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to create account. Email may already be in use.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background relative overflow-hidden">
      {/* Background gradients for premium glassmorphism overlay */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-primary/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-[500px] h-[500px] rounded-full bg-accent/5 blur-[120px] pointer-events-none" />

      <div className="w-full max-w-md p-8 rounded-xl border border-border bg-surface-elevated shadow-2xl relative z-10 mx-4 animate-scale-in">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-xl bg-primary/10 border border-primary/20 text-primary font-display font-black text-2xl tracking-tighter mb-3">
            P
          </div>
          <h1 className="font-display font-semibold text-2xl text-foreground tracking-tight">
            Create account
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Get 3 active tracker slots on our standard free tier
          </p>
        </div>

        <form onSubmit={handleSignup} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-mono uppercase tracking-widest text-muted-foreground mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                autoFocus
                placeholder="Sarah Connor"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-border bg-background text-sm text-foreground focus:outline-none focus:border-primary/50 transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] text-mono uppercase tracking-widest text-muted-foreground mb-1.5">
                Company Name
              </label>
              <input
                type="text"
                placeholder="Acme Corp"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-border bg-background text-sm text-foreground focus:outline-none focus:border-primary/50 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-mono uppercase tracking-widest text-muted-foreground mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              placeholder="sarah@acme.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-border bg-background text-sm text-foreground focus:outline-none focus:border-primary/50 transition-colors"
            />
          </div>

          <div>
            <label className="block text-[11px] text-mono uppercase tracking-widest text-muted-foreground mb-1.5">
              Password
            </label>
            <input
              type="password"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 px-3 rounded-md border border-border bg-background text-sm text-foreground focus:outline-none focus:border-primary/50 transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full h-10 mt-6 rounded-md bg-primary text-primary-foreground font-medium text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {isPending ? "Creating account..." : "Sign Up"}
          </button>
        </form>

        <div className="text-center mt-6 pt-4 border-t border-border/40 text-xs text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="text-primary hover:underline font-medium">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
