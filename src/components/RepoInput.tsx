import React, { useState } from 'react';
import { FileSearch, Search, Loader2, Sparkles } from 'lucide-react';
import { clsx } from 'clsx';

interface RepoInputProps {
  onAnalyze: (url: string) => void;
  onSelectFiles?: (url: string) => void;
  isLoading: boolean;
  isPreparingFileScope?: boolean;
  theme: 'light' | 'dark';
  topContent?: React.ReactNode;
}

export function RepoInput({ onAnalyze, onSelectFiles, isLoading, isPreparingFileScope = false, theme, topContent }: RepoInputProps) {
  const [url, setUrl] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (url.trim()) {
      onAnalyze(url.trim());
    }
  };

  const isDark = theme === 'dark';

  return (
    <div className={clsx(
      "w-full p-8 backdrop-blur-xl rounded-2xl shadow-2xl border relative group overflow-hidden transition-colors duration-500",
      isDark
        ? "bg-stone-900/80 border-stone-800"
        : "bg-white/80 border-amber-100 shadow-amber-100"
    )}>
      {/* Glow Effect */}
      <div className={clsx(
        "absolute -top-20 -right-20 w-40 h-40 rounded-full blur-3xl transition-all duration-700",
        isDark
          ? "bg-amber-500/10 group-hover:bg-amber-500/20"
          : "bg-amber-400/20 group-hover:bg-amber-400/30"
      )}></div>

      {topContent}

      <p className={clsx(
        "mb-8 text-sm relative z-10 transition-colors",
        isDark ? "text-stone-400" : "text-stone-500"
      )}>
        输入 GitHub 仓库地址，AI 将为您分析核心架构并生成可视化全景图。
      </p>

      <form onSubmit={handleSubmit} className="space-y-5 relative z-10">
        <div className="relative group/input">
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://github.com/facebook/react"
            className={clsx(
              "w-full pl-11 pr-4 py-3.5 border rounded-xl focus:ring-2 outline-none transition-all text-sm",
              isDark
                ? "bg-stone-900/50 border-stone-700 focus:ring-amber-500/50 focus:border-amber-500 text-stone-200 placeholder-stone-600 group-hover/input:border-stone-600"
                : "bg-amber-50/50 border-amber-200 focus:ring-amber-500/30 focus:border-amber-500 text-stone-800 placeholder-stone-400 group-hover/input:border-amber-300"
            )}
            required
          />
          <Search className={clsx(
            "absolute left-4 top-3.5 w-5 h-5 transition-colors",
            isDark
              ? "text-stone-500 group-focus-within/input:text-amber-400"
              : "text-stone-400 group-focus-within/input:text-amber-500"
          )} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="submit"
            disabled={isLoading || isPreparingFileScope || !url}
            className="py-3.5 px-6 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm shadow-lg shadow-amber-900/20 hover:shadow-amber-900/40 transform hover:-translate-y-0.5 active:translate-y-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span className="animate-pulse">分析仓库...</span>
              </>
            ) : (
              <>
                完整项目
                <Sparkles className="w-4 h-4" />
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onSelectFiles?.(url.trim())}
            disabled={isLoading || isPreparingFileScope || !url || !onSelectFiles}
            className={clsx(
              "py-3.5 px-6 rounded-xl border font-semibold transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm",
              isDark
                ? "border-stone-700 bg-stone-900 text-stone-300 hover:bg-stone-800"
                : "border-amber-200 bg-white text-stone-700 hover:bg-amber-50"
            )}
          >
            {isPreparingFileScope ? <Loader2 className="w-5 h-5 animate-spin" /> : <FileSearch className="w-4 h-4" />}
            选择文件分析
          </button>
        </div>
      </form>
    </div>
  );
}
