"use client";

import {
  BookOpen,
  CalendarDays,
  House,
  ShoppingBasket,
  UserRound,
} from "lucide-react";
import type { TabKey } from "@/lib/app-types";
import { usePrefs } from "@/lib/prefs";

const ITEMS: {
  key: TabKey;
  label: string;
  labelEn: string;
  icon: typeof House;
}[] = [
  { key: "home", label: "Beranda", labelEn: "Home", icon: House },
  { key: "plan", label: "Rencana", labelEn: "Plan", icon: CalendarDays },
  {
    key: "shopping",
    label: "Belanja",
    labelEn: "Shopping",
    icon: ShoppingBasket,
  },
  { key: "recipes", label: "Resep", labelEn: "Recipes", icon: BookOpen },
  { key: "profile", label: "Profil", labelEn: "Profile", icon: UserRound },
];

export default function BottomNav({
  active,
  onChange,
}: {
  active: TabKey;
  onChange: (tab: TabKey) => void;
}) {
  const { L } = usePrefs();
  return (
    <nav className="safe-bottom shrink-0 border-t border-stone-200/70 bg-white/95 px-2 pb-2 pt-2 shadow-nav backdrop-blur">
      <div className="flex items-center justify-around">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onChange(item.key)}
              aria-current={isActive ? "page" : undefined}
              className="flex w-16 flex-col items-center gap-1 rounded-2xl py-1 transition active:scale-95"
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-2xl transition ${
                  isActive
                    ? "bg-brand text-white shadow-hero"
                    : "text-stone-400 hover:bg-stone-100 hover:text-stone-600"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={2.2} />
              </span>
              <span
                className={`text-[10px] font-bold tracking-tight ${
                  isActive ? "text-brand" : "text-stone-400"
                }`}
              >
                {L(item.label, item.labelEn)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
