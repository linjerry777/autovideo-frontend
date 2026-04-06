"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Clapperboard,
  Clock3,
  Users,
  Settings2,
} from "lucide-react";

const nav = [
  { href: "/",          label: "控制台",   icon: LayoutDashboard },
  { href: "/generate",  label: "生成影片", icon: Clapperboard },
  { href: "/history",   label: "歷史記錄", icon: Clock3 },
  { href: "/accounts",  label: "帳號管理", icon: Users },
  { href: "/settings",  label: "設定",     icon: Settings2 },
];

export function Sidebar() {
  const path = usePathname();
  return (
    <aside className="w-[220px] shrink-0 flex flex-col bg-white border-r border-gray-200 h-screen">

      {/* Logo */}
      <div className="px-5 pt-6 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-green-600 flex items-center justify-center flex-shrink-0">
            <svg viewBox="0 0 24 24" fill="white" className="w-4 h-4">
              <path d="M8 5v14l11-7z" />
            </svg>
          </div>
          <div>
            <p className="font-semibold text-sm text-gray-900 tracking-tight">AutoVideo</p>
            <p className="text-[10px] text-gray-400 leading-tight">AI 短影音平台</p>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="mx-4 h-px bg-gray-100" />

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-0.5">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = path === href;
          return (
            <Link
              key={href}
              href={href}
              className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-150 cursor-pointer relative
                ${active
                  ? "bg-green-50 text-green-700"
                  : "text-gray-500 hover:text-gray-900 hover:bg-gray-50"
                }`}
            >
              {active && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-green-600 rounded-r-full" />
              )}
              <Icon
                size={15}
                className={`flex-shrink-0 transition-colors ${active ? "text-green-600" : "text-gray-400 group-hover:text-gray-600"}`}
                strokeWidth={active ? 2.2 : 1.8}
              />
              <span className={`font-medium ${active ? "text-green-700" : ""}`}>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="mx-4 h-px bg-gray-100" />
      <div className="px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
          <span className="text-[11px] text-gray-400 font-medium">系統運行中</span>
        </div>
      </div>
    </aside>
  );
}
