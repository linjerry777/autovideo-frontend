"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { apiClient, type Stats, type Job } from "@/lib/api";
import { Film, CheckCircle, TrendingUp, CalendarClock, ArrowRight, X } from "lucide-react";

const STEP_LABELS: Record<string, string> = {
  news: "抓新聞", screenshot: "截圖", audio: "語音", video: "影片", upload: "上傳",
};
const STEPS = ["news", "screenshot", "audio", "video", "upload"] as const;

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    done:      "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 ring-1 ring-emerald-500/10",
    running:   "bg-green-500/10 text-green-700 border-green-500/20 ring-1 ring-green-500/10",
    failed:    "bg-red-500/10 text-red-600 border-red-500/20 ring-1 ring-red-500/10",
    queued:    "bg-amber-500/10 text-amber-600 border-amber-500/20 ring-1 ring-amber-500/10",
    news_ready:"bg-amber-500/10 text-amber-600 border-amber-500/20 ring-1 ring-amber-500/10",
    cancelled: "bg-zinc-500/10 text-zinc-500 border-zinc-500/20 ring-1 ring-zinc-500/10",
  };
  const labels: Record<string, string> = {
    done: "完成", running: "執行中", failed: "失敗", queued: "排隊中",
    news_ready: "等待確認", cancelled: "已取消",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[status] ?? "bg-gray-50 text-gray-400 border-gray-200"}`}>
      {labels[status] ?? status}
    </span>
  );
}

export default function Dashboard() {
  const [stats, setStats]         = useState<Stats | null>(null);
  const [recentJobs, setRecentJobs] = useState<Job[]>([]);
  const [activeJob, setActiveJob]   = useState<Job | null>(null);
  const cancelledRef    = useRef<Set<number>>(new Set());
  const activeJobIdRef  = useRef<number | null>(null);
  useEffect(() => { activeJobIdRef.current = activeJob?.id ?? null; }, [activeJob?.id]);

  const refresh = useCallback(async () => {
    try {
      const [s, j] = await Promise.all([apiClient.getStats(), apiClient.listJobs(10)]);
      setStats(s); setRecentJobs(j);
      const runningJob = j.find((x: Job) => x.status === "running" && !cancelledRef.current.has(x.id));
      if (runningJob) {
        setActiveJob(prev => prev ? { ...prev, ...runningJob } as Job : runningJob);
      } else {
        const curId = activeJobIdRef.current;
        if (curId) {
          const updated = j.find((x: Job) => x.id === curId);
          if (updated && (updated.status === "cancelled" || updated.status === "failed")) {
            setActiveJob(null);
          } else if (updated) {
            setActiveJob(updated as Job);
          }
        }
      }
    } catch { /* API not ready */ }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  const handleCancelActive = async () => {
    if (!activeJob) return;
    if (!confirm("確定要取消此任務？")) return;
    const jobId = activeJob.id;
    cancelledRef.current.add(jobId);
    try { await apiClient.cancelJob(jobId); } catch {}
    setActiveJob(null);
    setTimeout(() => { cancelledRef.current.delete(jobId); }, 10000);
  };

  const statCards = [
    {
      label: "總影片數",
      value: stats?.total ?? "—",
      sub: "累計生成",
      icon: Film,
      color: "text-green-600",
      bg: "bg-green-500/[0.08]",
    },
    {
      label: "成功率",
      value: stats ? `${stats.success_rate}%` : "—",
      sub: "任務完成率",
      icon: TrendingUp,
      color: "text-emerald-600",
      bg: "bg-emerald-500/[0.08]",
    },
    {
      label: "本月完成",
      value: stats?.done ?? "—",
      sub: "本月產出",
      icon: CheckCircle,
      color: "text-sky-600",
      bg: "bg-sky-500/[0.08]",
    },
    {
      label: "下次執行",
      value: "08:00",
      sub: "每日自動排程",
      icon: CalendarClock,
      color: "text-amber-600",
      bg: "bg-amber-500/[0.08]",
    },
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">控制台</h1>
          <p className="text-sm text-gray-500 mt-1">管理 AI 短影音生成流程</p>
        </div>
        <Link href="/generate"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-green-600 hover:bg-green-700 text-white transition-all duration-150 glow-sm cursor-pointer">
          <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4"><path d="M8 5v14l11-7z" /></svg>
          生成新影片
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, sub, icon: Icon, color, bg }) => (
          <div key={label} className="glass rounded-2xl p-5 hover:border-gray-300 transition-all duration-200 group">
            <div className="flex items-start justify-between mb-4">
              <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">{label}</p>
              <div className={`w-8 h-8 rounded-xl ${bg} flex items-center justify-center flex-shrink-0`}>
                <Icon size={15} className={color} />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900 tabular-nums">{value}</p>
            <p className="text-xs text-gray-400 mt-1.5">{sub}</p>
          </div>
        ))}
      </div>

      {/* Running job banner */}
      {activeJob && activeJob.status === "running" && (
        <div className="glass rounded-2xl p-5 border-green-500/20">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="relative w-4 h-4 flex-shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-50" />
                <span className="relative inline-flex rounded-full h-4 w-4 bg-green-500 items-center justify-center">
                  <span className="w-1.5 h-1.5 bg-white rounded-full" />
                </span>
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  任務進行中
                  {activeJob.topic && <span className="text-gray-500 font-normal ml-2">— {activeJob.topic}</span>}
                </p>
                <p className="text-xs text-gray-400 mt-0.5">{activeJob.date}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/generate"
                className="inline-flex items-center gap-1 text-xs text-green-600 hover:text-green-700 transition-colors cursor-pointer font-medium">
                詳情 <ArrowRight size={12} />
              </Link>
              <button onClick={handleCancelActive}
                className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 transition-colors cursor-pointer">
                <X size={12} /> 取消
              </button>
            </div>
          </div>

          {/* Step progress */}
          <div className="flex gap-2">
            {STEPS.map(s => {
              const val = (activeJob[`step_${s}` as keyof Job] as string) || "pending";
              return (
                <div key={s} className="flex-1">
                  <div className={`h-1.5 w-full rounded-full mb-1.5 transition-all duration-500 ${
                    val === "done"    ? "bg-emerald-500" :
                    val === "running" ? "bg-green-500" :
                    val === "failed"  ? "bg-red-500" :
                    "bg-gray-100"
                  }`}>
                    {val === "running" && (
                      <div className="h-full w-1/2 bg-green-300/50 rounded-full animate-pulse" />
                    )}
                  </div>
                  <p className={`text-[10px] font-medium ${
                    val === "done"    ? "text-emerald-600" :
                    val === "running" ? "text-green-600" :
                    val === "failed"  ? "text-red-500" :
                    "text-gray-300"
                  }`}>{STEP_LABELS[s]}</p>
                </div>
              );
            })}
          </div>

          {activeJob.tokens_used ? (
            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200">
              <span className="text-xs text-gray-400">Token</span>
              <span className="text-xs text-gray-500 font-mono">{activeJob.tokens_used.toLocaleString()}</span>
              <span className="text-[10px] text-gray-300">≈ ${((activeJob.tokens_used / 1_000_000) * 3).toFixed(4)}</span>
            </div>
          ) : null}
        </div>
      )}

      {/* Recent jobs */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">最近記錄</h2>
          <Link href="/history" className="text-xs text-green-600 hover:text-green-700 transition-colors cursor-pointer inline-flex items-center gap-1">
            查看全部 <ArrowRight size={11} />
          </Link>
        </div>
        <div className="glass rounded-2xl overflow-hidden">
          {recentJobs.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-gray-300 text-sm">尚無記錄</p>
              <p className="text-gray-200 text-xs mt-1">開始生成第一支影片吧</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200">
                  {["日期", "主題", "狀態", "步驟", "操作"].map(h => (
                    <th key={h} className="text-left px-5 py-3.5 text-[11px] text-gray-400 font-semibold uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentJobs.map((job: Job) => (
                  <tr key={job.id} className="hover:bg-gray-50 transition-colors group">
                    <td className="px-5 py-3.5">
                      <span className="text-sm text-gray-600 font-mono tabular-nums">{job.date}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-sm text-gray-500 truncate max-w-[160px] block">{job.topic ?? "AI 科技新跡"}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={job.status} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex gap-1 items-center">
                        {STEPS.map(s => {
                          const val = job[`step_${s}` as keyof Job] as string;
                          return (
                            <div key={s} title={STEP_LABELS[s]} className={`w-1.5 h-5 rounded-sm transition-colors ${
                              val === "done"    ? "bg-emerald-500" :
                              val === "failed"  ? "bg-red-500" :
                              val === "running" ? "bg-green-500 animate-pulse" :
                              "bg-gray-100"
                            }`} />
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      {job.status === "done" && (
                        <a href={apiClient.videoUrl(job.id)} target="_blank" rel="noreferrer"
                          className="text-xs text-green-600 hover:text-green-700 transition-colors cursor-pointer font-medium opacity-0 group-hover:opacity-100">
                          預覽 →
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
