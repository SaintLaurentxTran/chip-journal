"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Lock, Mail } from "lucide-react";
import { createClient } from "@/src/utils/supabase/client";
import { CatFaceIcon, PawPrintIcon } from "@/src/components/icons/CatIcons";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInError) {
      setError("Email hoặc mật khẩu chưa đúng. Vui lòng kiểm tra lại nhé!");
      setLoading(false);
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <main className="max-w-md mx-auto px-4 pt-10 sm:pt-16">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#8B756A] hover:text-[#4A3B32] mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Quay lại Nhật ký
      </Link>

      <div className="bg-white rounded-[32px] border-2 border-[#F5E6DC] p-7 sm:p-8 shadow-[0_12px_36px_rgba(255,181,194,0.2)]">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-3xl bg-[#FFE4EC] border-2 border-[#FFB5C2] flex items-center justify-center mb-3 shadow-xs">
            <CatFaceIcon className="w-11 h-11" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#4A3B32]">
            Chào mừng về nhà!
          </h1>
          <p className="text-sm text-[#8B756A] mt-1">
            Đăng nhập bằng tài khoản gia đình để viết nhật ký và đăng ảnh bé mèo.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-bold text-[#4A3B32] mb-1.5"
            >
              Email thành viên
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#A68E82] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ba-hoac-me@example.com"
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2] focus:border-[#FFB5C2]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-bold text-[#4A3B32] mb-1.5"
            >
              Mật khẩu
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#A68E82] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2] focus:border-[#FFB5C2]"
              />
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-[#FFF0F3] border border-[#FFB5C2] text-xs font-bold text-[#B53D56]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#FFB5C2] hover:bg-[#FFA0B1] disabled:opacity-60 text-[#4A3B32] font-display font-extrabold text-base flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Đang đăng nhập...
              </>
            ) : (
              <>
                <PawPrintIcon className="w-5 h-5" />
                Đăng nhập gia đình
              </>
            )}
          </button>
        </form>
      </div>
    </main>
  );
}
