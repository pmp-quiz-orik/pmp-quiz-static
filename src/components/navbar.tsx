"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useProfile } from "@/lib/profile-context";
import { cn } from "@/lib/utils";
import { BookOpen, BarChart3, Target, Settings, User } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: BookOpen },
  { href: "/exam", label: "Exam", icon: Target },
  { href: "/history", label: "History", icon: BarChart3 },
  { href: "/study-plan", label: "Study Plan", icon: Target },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Navbar() {
  const pathname = usePathname();
  const { activeProfile, profiles, switchProfile } = useProfile();

  // Hide navbar on exam play page
  if (pathname?.startsWith("/exam/play")) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-gray-800 bg-gray-950/90 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 flex items-center justify-between h-14">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-indigo-400" />
          <span className="font-bold text-white">PMP Quiz</span>
          <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full font-medium">
            BETA
          </span>
        </Link>

        {/* Nav Links */}
        <nav className="hidden md:flex items-center gap-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors",
                pathname === href
                  ? "bg-indigo-600/20 text-indigo-300"
                  : "text-gray-400 hover:text-gray-200 hover:bg-gray-800"
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          ))}
        </nav>

        {/* Profile Selector */}
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-gray-500" />
          <select
            value={activeProfile?.id ?? ""}
            onChange={(e) => switchProfile(Number(e.target.value))}
            className="bg-gray-800 border border-gray-700 text-gray-300 text-sm rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mobile Nav */}
      <nav className="md:hidden flex items-center justify-around border-t border-gray-800 py-1">
        {NAV_ITEMS.slice(0, 4).map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex flex-col items-center gap-0.5 px-2 py-1 rounded text-[10px] transition-colors",
              pathname === href
                ? "text-indigo-400"
                : "text-gray-500 hover:text-gray-300"
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
