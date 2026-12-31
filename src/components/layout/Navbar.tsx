"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookHeart,
  HeartPulse,
  Images,
  LogIn,
  LogOut,
  Settings,
  Trophy,
} from "lucide-react";
import { createClient } from "@/src/utils/supabase/client";
import { CatFaceIcon } from "@/src/components/icons/CatIcons";
import { NotificationBell } from "@/src/components/notifications/NotificationBell";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    supabase.auth.getUser().then(({ data }) => {
      setUserId(data.user?.id ?? null);
      setUserEmail(data.user?.email ?? null);
      setAuthLoaded(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null);
      setUserEmail(session?.user?.email ?? null);
      setAuthLoaded(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setUserId(null);
    setUserEmail(null);
    router.refresh();
  }

  const navItems = [
    { href: "/", label: "Nhật ký", icon: BookHeart },
    { href: "/gallery", label: "Thư viện", icon: Images },
    { href: "/milestones", label: "Cột mốc", icon: Trophy },
    { href: "/health", label: "Sức khỏe", icon: HeartPulse },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      {/* Top Header */}
      <header className="sticky top-0 z-40 backdrop-blur-md bg-[#FFFBF5]/85 border-b border-[#F5E6DC]">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 group focus:outline-none"
          >
            <div className="w-10 h-10 rounded-2xl bg-[#FFE4EC] border-2 border-[#FFB5C2] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <CatFaceIcon className="w-7 h-7" />
            </div>
            <div>
              <span className="font-display font-extrabold text-lg tracking-tight text-[#4A3B32] block leading-none">
                Chip Journal
              </span>
              <span className="text-[11px] font-semibold text-[#9C8275]">
                Nhật ký nuôi mèo 🐾
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1.5 bg-white/90 p-1.5 rounded-full border border-[#F5E6DC] shadow-xs">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all ${
                    active
                      ? "bg-[#FFB5C2] text-[#4A3B32] shadow-xs"
                      : "text-[#7A6458] hover:bg-[#FFF0E6] hover:text-[#4A3B32]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
            {userEmail && (
              <Link
                href="/settings"
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold transition-all ${
                  isActive("/settings")
                    ? "bg-[#D4B5FF] text-[#4A3B32] shadow-xs"
                    : "text-[#7A6458] hover:bg-[#F6EEFF] hover:text-[#4A3B32]"
                }`}
              >
                <Settings className="w-4 h-4" />
                Cài đặt
              </Link>
            )}
          </nav>

          {/* Auth Action & Notification Bell */}
          <div className="flex items-center gap-2">
            {authLoaded && userId && <NotificationBell userId={userId} />}
            {authLoaded && userEmail ? (
              <button
                type="button"
                onClick={handleSignOut}
                title={`Đăng xuất (${userEmail})`}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold bg-white border border-[#F5E6DC] text-[#7A6458] hover:bg-[#FFE8EC] hover:text-[#4A3B32] hover:border-[#FFB5C2] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-bold bg-[#FFD6A5] text-[#4A3B32] hover:bg-[#FFC785] shadow-xs transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Gia đình đăng nhập</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#F5E6DC] px-1.5 py-2 flex items-center justify-around shadow-[0_-4px_20px_rgba(74,59,50,0.06)]">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-2xl text-[11px] font-bold transition-colors ${
                active ? "bg-[#FFE4EC] text-[#4A3B32]" : "text-[#8B756A]"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        {userEmail ? (
          <Link
            href="/settings"
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-2xl text-[11px] font-bold transition-colors ${
              isActive("/settings") ? "bg-[#EFE4FF] text-[#4A3B32]" : "text-[#8B756A]"
            }`}
          >
            <Settings className="w-5 h-5" />
            <span>Cài đặt</span>
          </Link>
        ) : (
          <Link
            href="/login"
            className={`flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-2xl text-[11px] font-bold transition-colors ${
              isActive("/login") ? "bg-[#FFEBD2] text-[#4A3B32]" : "text-[#8B756A]"
            }`}
          >
            <LogIn className="w-5 h-5" />
            <span>Đăng nhập</span>
          </Link>
        )}
      </nav>
    </>
  );
}
