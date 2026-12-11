
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AdminLogin() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setLoading(true);
    setError("");

    const { data, error: loginError } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

    if (loginError || !data.user) {
      setError("Invalid email or password.");
      setLoading(false);
      return;
    }

    const { data: isAdmin, error: adminError } =
      await supabase.rpc("is_admin");

    if (adminError || !isAdmin) {
      await supabase.auth.signOut();
      setError("Access denied. Admin account required.");
      setLoading(false);
      return;
    }

    router.push("/admin/dashboard");
  };

  return (
    <main className="min-h-screen bg-[#eeeee8] flex items-center justify-center px-5">
      <div className="w-full max-w-md">

        <div className="text-center mb-10">
          <h1 className="text-4xl font-black tracking-tight text-[#171815]">
            URBAN AURA<span className="text-[#c8ff00]">.</span>
          </h1>

          <p className="text-xs font-semibold tracking-[0.3em] mt-3 text-[#171815]">
            ADMINISTRATION
          </p>
        </div>

        <div className="bg-[#e3e3da] p-8 md:p-10 border border-[#d4d4cb] shadow-xl">

          <h2 className="text-2xl font-bold text-[#171815]">
            Welcome Back
          </h2>

          <p className="text-sm text-[#55564f] mt-2 mb-8">
            Sign in to manage your store.
          </p>

          <form onSubmit={handleLogin} className="space-y-5">

            <div>
              <label className="block text-xs font-bold mb-2 tracking-wider text-[#171815]">
                EMAIL ADDRESS
              </label>

              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                required
                className="w-full border border-[#bdbdb3] bg-[#eeeee8] text-[#171815] placeholder:text-[#77776f] px-4 py-3 text-sm outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00] transition"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-2 tracking-wider text-[#171815]">
                PASSWORD
              </label>

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className="w-full border border-[#bdbdb3] bg-[#eeeee8] text-[#171815] placeholder:text-[#77776f] px-4 py-3 text-sm outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00] transition"
              />
            </div>

            {error && (
              <p className="text-sm font-semibold text-red-700 bg-red-100 border border-red-200 p-3">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#171815] text-[#c8ff00] py-4 text-sm font-black tracking-widest hover:bg-[#c8ff00] hover:text-[#171815] disabled:opacity-50 transition duration-200"
            >
              {loading ? "SIGNING IN..." : "SIGN IN"}
            </button>

          </form>
        </div>

        <p className="text-center text-xs font-medium text-[#55564f] mt-6">
          URBAN AURA CLOTHING © 2026
        </p>

      </div>
    </main>
  );
}
