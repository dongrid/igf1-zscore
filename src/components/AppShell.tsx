"use client";

import { Sun, Moon } from "lucide-react";

// PES 共通（ped-endo-app-template と全アプリで同じ内容）

const widths = {
  "2xl": "max-w-2xl",
  "3xl": "max-w-3xl",
  "4xl": "max-w-4xl",
  "5xl": "max-w-5xl",
  "6xl": "max-w-6xl",
  "7xl": "max-w-7xl",
} as const;

interface AppShellProps {
  title: string;
  children: React.ReactNode;
  /** 出典など。免責の1行の上に出る */
  footer?: React.ReactNode;
  /** タイトルの右に置く小さな操作（男女の切り替えなど） */
  headerExtra?: React.ReactNode;
  maxWidth?: keyof typeof widths;
}

function toggleTheme() {
  const next = !document.documentElement.classList.contains("dark");
  document.documentElement.classList.toggle("dark", next);
  localStorage.setItem("theme", next ? "dark" : "light");
}

export default function AppShell({
  title,
  children,
  footer,
  headerExtra,
  maxWidth = "4xl",
}: AppShellProps) {
  const w = widths[maxWidth];
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className={`${w} mx-auto flex h-14 w-full items-center gap-3 px-4 sm:px-6`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" width={20} height={20} className="shrink-0" />
          <h1 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h1>
          {headerExtra}
          <button
            type="button"
            onClick={toggleTheme}
            className="ml-auto rounded-md p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            aria-label="テーマ切り替え"
          >
            <Moon size={18} className="dark:hidden" />
            <Sun size={18} className="hidden dark:block" />
          </button>
        </div>
      </header>

      <main className={`${w} mx-auto w-full flex-1 px-4 py-6 sm:px-6`}>{children}</main>

      <footer className={`${w} mx-auto w-full px-4 pb-8 pt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400 sm:px-6`}>
        {footer && <div className="mb-3 space-y-1">{footer}</div>}
        <p className="text-slate-400 [word-break:keep-all] dark:text-slate-500">
          本ツールは診療支援目的です。最終判断は必ず医師が行ってください。
        </p>
      </footer>
    </div>
  );
}
