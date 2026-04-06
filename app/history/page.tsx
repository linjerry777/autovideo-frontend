"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  RotateCcw, Upload, StopCircle, Trash2, RefreshCw,
  ChevronDown, ChevronUp, Play, ExternalLink, X, ZoomIn,
} from "lucide-react";
import { apiClient, type Job } from "@/lib/api";

const STEPS = ["news", "screenshot", "audio", "video", "upload"] as const;
const STEP_LABELS: Record<string, string> = {
  news: "新聞", screenshot: "截圖", audio: "語音", video: "影片", upload: "上傳",
};

// ── Status Badge ────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    done:      "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 ring-1 ring-emerald-500/10",
    running:   "bg-green-500/10 text-green-700 border-green-500/20 ring-1 ring-green-500/10",
    failed:    "bg-red-500/10 text-red-600 border-red-500/20 ring-1 ring-red-500/10",
    queued:    "bg-amber-500/10 text-amber-600 border-amber-500/20 ring-1 ring-amber-500/10",
    pending:   "bg-gray-50 text-gray-400 border-gray-200",
    uploading: "bg-sky-500/10 text-sky-600 border-sky-500/20 ring-1 ring-sky-500/10",
    cancelled: "bg-zinc-500/10 text-zinc-500 border-zinc-500/20 ring-1 ring-zinc-500/10",
    review:    "bg-amber-500/10 text-amber-600 border-amber-500/20 ring-1 ring-amber-500/10",
  };
  const labels: Record<string, string> = {
    done: "完成", running: "執行中", failed: "失敗", queued: "排隊中",
    pending: "待處理", uploading: "上傳中", cancelled: "已取消", review: "待審核截圖",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[status] ?? "bg-gray-50 text-gray-400 border-gray-200"}`}>
      {labels[status] ?? status}
    </span>
  );
}

// ── Script Review ────────────────────────────────────────────────────────────
function ScriptReview({ job, onConfirm }: { job: Job; onConfirm: () => void }) {
  type NewsItem = { hook: string; title: string; summary: string; script: string; source_url: string; source_name: string };
  const [items, setItems]   = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);

  useEffect(() => {
    apiClient.getJobNews(job.id)
      .then(d => setItems(d.items ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [job.id]);

  function update(i: number, field: keyof NewsItem, val: string) {
    setItems(prev => prev.map((it, idx) => idx === i ? { ...it, [field]: val } : it));
  }

  async function handleConfirm() {
    setSaving(true);
    try { await apiClient.confirmScript(job.id, items as never); onConfirm(); }
    catch (err) { alert("確認失敗：" + err); setSaving(false); }
  }

  const fieldMeta = {
    hook:    "鉤子",
    title:   "標題",
    summary: "摘要",
    script:  "旁白腳本",
  } as const;

  if (loading) return (
    <div className="flex items-center gap-2 py-4 text-gray-400 text-sm">
      <span className="w-4 h-4 border-2 border-gray-200 border-t-transparent rounded-full animate-spin" />
      載入腳本中...
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-gray-700">腳本審核與調整</h3>
          <p className="text-xs text-gray-400 mt-0.5">確認後開始截圖流程</p>
        </div>
        <button onClick={handleConfirm} disabled={saving}
          className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-green-600 hover:bg-green-700 text-white disabled:opacity-40 cursor-pointer transition-colors">
          {saving ? <><span className="w-3 h-3 border border-white/40 border-t-transparent rounded-full animate-spin" /> 處理中...</> : "確認腳本，繼續"}
        </button>
      </div>

      <div className="space-y-3">
        {items.map((item, i) => (
          <div key={i} className="border border-gray-200 rounded-xl p-4 space-y-3 bg-white">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-green-500/20 text-green-700 text-[10px] flex items-center justify-center font-bold flex-shrink-0">{i + 1}</span>
              <a href={item.source_url} target="_blank" rel="noreferrer"
                className="text-[11px] text-gray-400 hover:text-green-600 truncate max-w-xs transition-colors flex items-center gap-1">
                {item.source_name} <ExternalLink size={9} />
              </a>
            </div>
            {(["hook", "title", "summary", "script"] as const).map(field => (
              <div key={field}>
                <label className="text-[10px] text-gray-400 uppercase tracking-wider mb-1 block">{fieldMeta[field]}</label>
                {field === "script" || field === "summary" ? (
                  <textarea rows={field === "script" ? 3 : 2} value={item[field]}
                    onChange={e => update(i, field, e.target.value)}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-800 focus:outline-none focus:border-green-500 resize-none transition-colors" />
                ) : (
                  <input value={item[field]}
                    onChange={e => update(i, field, e.target.value)}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-xs text-gray-800 focus:outline-none focus:border-green-500 transition-colors" />
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Screenshot Review ────────────────────────────────────────────────────────
type ShotInfo = { index: number; filename: string; url: string | null; exists: boolean };
type NewsItemMeta = { title: string; source_name: string; source_url: string };

function ScreenshotReview({ job, onContinue, onCancel }: {
  job: Job; onContinue: () => void; onCancel: () => void;
}) {
  const [shots, setShots]       = useState<ShotInfo[]>([]);
  const [news, setNews]         = useState<NewsItemMeta[]>([]);
  const [retaking, setRetaking] = useState<Record<number, boolean>>({});
  const [editUrl, setEditUrl]   = useState<Record<number, string>>({});
  const [editMode, setEditMode] = useState<Record<number, boolean>>({});
  const [continuing, setContinuing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api").replace("/api", "");

  useEffect(() => {
    apiClient.getJobScreenshots(job.id).then(setShots).catch(() => {});
    apiClient.getJobNews(job.id).then(d => setNews(d.items ?? [])).catch(() => {});
  }, [job.id]);

  async function handleRetake(n: number) {
    setRetaking(r => ({ ...r, [n]: true }));
    try {
      const res = await apiClient.retakeScreenshot(job.id, n, editUrl[n] || undefined);
      setShots(prev => prev.map(s => s.index === n ? { ...s, url: res.url, exists: true } : s));
      setEditMode(m => ({ ...m, [n]: false }));
    } catch (err) { alert("重截失敗：" + err); }
    finally { setRetaking(r => ({ ...r, [n]: false })); }
  }

  async function handleContinue() {
    setContinuing(true);
    try { await apiClient.continueJob(job.id); onContinue(); }
    catch (err) { alert("繼續失敗：" + err); setContinuing(false); }
  }

  async function handleCancel() {
    if (!confirm("確定要取消這個任務嗎？")) return;
    setCancelling(true);
    try { await apiClient.cancelJob(job.id); onCancel(); }
    catch (err) { alert("取消失敗：" + err); setCancelling(false); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-gray-700">截圖審核</h3>
          <p className="text-xs text-gray-400 mt-0.5">確認截圖品質，確認後繼續生成語音與影片</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleCancel} disabled={cancelling}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl border border-red-500/20 text-red-500 hover:bg-red-500/10 disabled:opacity-40 cursor-pointer transition-colors">
            <StopCircle size={12} /> {cancelling ? "取消中..." : "取消任務"}
          </button>
          <button onClick={handleContinue} disabled={continuing}
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-xl bg-green-600 hover:bg-green-700 text-white disabled:opacity-40 cursor-pointer transition-colors">
            {continuing
              ? <><span className="w-3 h-3 border border-white/40 border-t-transparent rounded-full animate-spin" /> 繼續中...</>
              : "確認，繼續生成"}
          </button>
        </div>
      </div>

      {shots.length === 0 ? (
        <div className="flex items-center gap-2 py-4 text-gray-400 text-sm">
          <span className="w-4 h-4 border-2 border-gray-200 border-t-transparent rounded-full animate-spin" />
          載入截圖中...
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          {shots.map(shot => {
            const n = shot.index;
            const item = news[n - 1];
            const isEdit = editMode[n];
            return (
              <div key={shot.filename} className="rounded-xl border border-gray-200 bg-white overflow-hidden">
                <div className="relative group aspect-video bg-black/40">
                  {shot.exists && shot.url ? (
                    <img src={`${BASE}${shot.url}?t=${Date.now()}`} alt={`截圖 ${n}`}
                      className="w-full h-full object-cover object-top cursor-zoom-in"
                      onClick={() => setLightbox(`${BASE}${shot.url}`)} />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                      <X size={24} className="text-red-400/60" />
                      <p className="text-[10px] text-red-400/80 text-center px-2">截圖失敗</p>
                    </div>
                  )}
                  {shot.exists && shot.url && (
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <button onClick={() => setLightbox(`${BASE}${shot.url}`)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-white/20 hover:bg-white/30 text-white rounded-lg cursor-pointer">
                        <ZoomIn size={12} /> 放大
                      </button>
                    </div>
                  )}
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] bg-black/70 text-white/50">#{n}</span>
                  {!shot.exists && <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-red-500 flex items-center justify-center"><span className="text-[8px] text-white font-bold">!</span></span>}
                </div>

                <div className="px-3 py-2.5 space-y-2">
                  {item ? (
                    <>
                      <p className="text-[11px] text-gray-700 leading-snug line-clamp-2 font-medium">{item.title}</p>
                      <p className="text-[10px] text-gray-400">{item.source_name}</p>
                    </>
                  ) : (
                    <p className="text-xs text-gray-300">載入中...</p>
                  )}

                  {isEdit ? (
                    <div className="space-y-1.5">
                      <input
                        value={editUrl[n] ?? (item?.source_url || "")}
                        onChange={e => setEditUrl(u => ({ ...u, [n]: e.target.value }))}
                        placeholder="輸入新的新聞 URL..."
                        className="w-full bg-white border border-green-500/30 rounded-lg px-2 py-1.5 text-[11px] text-gray-700 focus:outline-none transition-colors" />
                      <div className="flex gap-1.5">
                        <button onClick={() => handleRetake(n)} disabled={retaking[n]}
                          className="flex-1 flex items-center justify-center gap-1 py-1 text-[11px] rounded-lg bg-green-600 hover:bg-green-700 text-white disabled:opacity-40 cursor-pointer transition-colors">
                          <RotateCcw size={10} /> {retaking[n] ? "截圖中..." : "重截"}
                        </button>
                        <button onClick={() => setEditMode(m => ({ ...m, [n]: false }))}
                          className="px-2 py-1 text-[11px] rounded-lg bg-gray-50 text-gray-400 hover:bg-gray-100 cursor-pointer transition-colors">
                          取消
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-1.5">
                      <button onClick={() => { setEditMode(m => ({ ...m, [n]: true })); if (!editUrl[n] && item?.source_url) setEditUrl(u => ({ ...u, [n]: item.source_url })); }}
                        className="flex-1 flex items-center justify-center gap-1 py-1 text-[10px] rounded-lg bg-white border border-gray-200 text-gray-400 hover:text-gray-700 hover:border-gray-300 cursor-pointer transition-colors">
                        換 URL
                      </button>
                      <button onClick={() => handleRetake(n)} disabled={retaking[n]}
                        className="flex-1 flex items-center justify-center gap-1 py-1 text-[10px] rounded-lg bg-white border border-gray-200 text-gray-400 hover:text-gray-700 hover:border-gray-300 disabled:opacity-30 cursor-pointer transition-colors">
                        <RotateCcw size={9} /> {retaking[n] ? "截圖中..." : "重截"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
          <img src={lightbox} className="max-w-4xl max-h-[90vh] object-contain rounded-xl shadow-2xl" alt="截圖放大" />
          <button className="absolute top-5 right-5 w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer transition-colors" onClick={() => setLightbox(null)}>
            <X size={16} className="text-white/70" />
          </button>
        </div>
      )}
    </div>
  );
}

// ── Main ─────────────────────────────────────────────────────────────────────
export default function History() {
  const [jobs, setJobs]         = useState<Job[]>([]);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [uploading, setUploading]   = useState<Record<number, boolean>>({});
  const [regen, setRegen]           = useState<Record<number, boolean>>({});
  const [cancelling, setCancelling] = useState<Record<number, boolean>>({});
  const [retrying, setRetrying]     = useState<Record<string, boolean>>({});
  const [cleaning, setCleaning]     = useState<Record<number, boolean>>({});

  const loadJobs = useCallback(() => apiClient.listJobs(50).then(setJobs).catch(() => {}), []);

  useEffect(() => {
    loadJobs();
    const interval = jobs.some(j => j.status === "running") ? 3000 : 10000;
    const t = setInterval(loadJobs, interval);
    return () => clearInterval(t);
  }, [loadJobs, jobs.length]);

  useEffect(() => {
    const reviewJob = jobs.find(j => j.step_audio === "review");
    if (reviewJob && expanded === null) setExpanded(reviewJob.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs]);

  async function handleUpload(e: React.MouseEvent, job: Job) {
    e.stopPropagation();
    setUploading(u => ({ ...u, [job.id]: true }));
    try { await apiClient.uploadJob(job.id); setTimeout(loadJobs, 1000); }
    catch (err) { alert("上傳失敗：" + err); }
    finally { setUploading(u => ({ ...u, [job.id]: false })); }
  }

  async function handleCancel(e: React.MouseEvent, job: Job) {
    e.stopPropagation();
    if (!confirm("確定要取消這個任務嗎？")) return;
    setCancelling(c => ({ ...c, [job.id]: true }));
    try { await apiClient.cancelJob(job.id); setTimeout(loadJobs, 800); }
    catch (err) { alert("取消失敗：" + err); }
    finally { setCancelling(c => ({ ...c, [job.id]: false })); }
  }

  async function handleRetryStep(job: Job, step: string) {
    const key = `${job.id}-${step}`;
    setRetrying(r => ({ ...r, [key]: true }));
    try {
      const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
      const r = await fetch(`${API}/jobs/${job.id}/retry/${step}`, { method: "POST" });
      if (!r.ok) throw new Error(await r.text());
      setTimeout(loadJobs, 800);
    } catch (err) { alert(`重跑 ${step} 失敗：` + err); }
    finally { setRetrying(r => ({ ...r, [key]: false })); }
  }

  async function handleCleanup(e: React.MouseEvent, job: Job) {
    e.stopPropagation();
    if (!confirm("確定要清理工作檔案嗎？（audio/截圖/片段，保留 output.mp4）")) return;
    setCleaning(c => ({ ...c, [job.id]: true }));
    try {
      const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
      const r = await fetch(`${API}/jobs/${job.id}/files`, { method: "DELETE" });
      const d = await r.json();
      alert(`已釋放 ${d.freed_mb} MB`);
    } catch (err) { alert("清理失敗：" + err); }
    finally { setCleaning(c => ({ ...c, [job.id]: false })); }
  }

  async function handleRegenerate(e: React.MouseEvent, job: Job) {
    e.stopPropagation();
    setRegen(r => ({ ...r, [job.id]: true }));
    try { await apiClient.regenerateJob(job.id); setTimeout(loadJobs, 500); }
    catch (err) { alert("重新生成失敗：" + err); }
    finally { setRegen(r => ({ ...r, [job.id]: false })); }
  }

  const isScriptReview = (job: Job) => job.step_screenshot === "script_review";
  const isReview = (job: Job) => job.step_audio === "review";

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">歷史記錄</h1>
          <p className="text-gray-500 text-sm mt-1">所有影片生成任務 · 共 {jobs.length} 筆</p>
        </div>
        <button onClick={loadJobs}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs text-gray-400 border border-gray-200 hover:border-gray-300 hover:text-gray-700 transition-colors cursor-pointer">
          <RefreshCw size={13} /> 重新整理
        </button>
      </div>

      {/* Table */}
      <div className="glass rounded-2xl overflow-hidden">
        {jobs.length === 0 ? (
          <div className="py-20 text-center space-y-2">
            <Play size={32} className="text-gray-200 mx-auto" />
            <p className="text-gray-300 text-sm">尚無記錄</p>
            <p className="text-gray-200 text-xs">前往「生成影片」開始第一支</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                {["#", "日期", "主題", "狀態", "步驟", "觸發", "操作"].map(h => (
                  <th key={h} className="text-left px-5 py-3.5 text-[11px] text-gray-400 font-semibold uppercase tracking-wide">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {jobs.map((job: Job) => (
                <React.Fragment key={job.id}>
                  {/* ── Row ── */}
                  <tr
                    onClick={() => setExpanded(expanded === job.id ? null : job.id)}
                    className={`hover:bg-gray-50 transition-colors cursor-pointer group
                      ${isReview(job) ? "bg-amber-500/[0.03] hover:bg-amber-500/[0.05]" : ""}
                      ${expanded === job.id ? "bg-gray-50" : ""}`}>
                    <td className="px-5 py-3.5">
                      <span className="text-xs text-gray-300 font-mono">#{job.id}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-sm text-gray-600 font-mono tabular-nums">{job.date}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-sm text-gray-500 truncate max-w-[160px] block">{job.topic ?? "AI 科技新聞"}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      {isReview(job) ? <StatusBadge status="review" /> : <StatusBadge status={job.status} />}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1">
                        {STEPS.map(s => {
                          const val = job[`step_${s}` as keyof Job] as string;
                          const isReviewStep = s === "audio" && val === "review";
                          return (
                            <div key={s} title={`${STEP_LABELS[s]}: ${val}`} className="flex flex-col items-center gap-0.5">
                              <div className={`w-1.5 h-4 rounded-sm transition-colors ${
                                val === "done"    ? "bg-emerald-500" :
                                val === "failed"  ? "bg-red-500" :
                                val === "running" ? "bg-green-500 animate-pulse" :
                                isReviewStep      ? "bg-amber-400 animate-pulse" :
                                "bg-gray-100"}`} />
                              <span className="text-[8px] text-gray-200">{STEP_LABELS[s][0]}</span>
                            </div>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-[11px] text-gray-300">{job.triggered_by === "schedule" ? "自動" : "手動"}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        {isScriptReview(job) && (
                          <span className="text-[10px] text-green-600 font-medium animate-pulse">待調腳本</span>
                        )}
                        {isReview(job) && (
                          <span className="text-[10px] text-amber-400 font-medium animate-pulse">待審截圖</span>
                        )}
                        {job.status === "running" && (
                          <button onClick={e => handleCancel(e, job)} disabled={cancelling[job.id]}
                            className="flex items-center gap-1 text-[11px] text-red-400 hover:text-red-300 cursor-pointer disabled:opacity-40 transition-colors">
                            <StopCircle size={11} /> {cancelling[job.id] ? "..." : "停止"}
                          </button>
                        )}
                        {job.status === "done" && (
                          <a href={apiClient.videoUrl(job.id)} target="_blank" rel="noreferrer"
                            onClick={e => e.stopPropagation()}
                            className="flex items-center gap-1 text-[11px] text-green-600 hover:text-green-700 transition-colors cursor-pointer">
                            <Play size={11} /> 預覽
                          </a>
                        )}
                        {job.status === "done" && job.step_upload !== "done" && job.step_upload !== "uploading" && (
                          <button onClick={e => handleUpload(e, job)} disabled={uploading[job.id]}
                            className="flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer disabled:opacity-40 transition-colors">
                            <Upload size={11} /> {uploading[job.id] ? "上傳中..." : "上傳"}
                          </button>
                        )}
                        {(job.status === "done" || job.status === "failed" || job.status === "cancelled") && (
                          <button onClick={e => handleRegenerate(e, job)} disabled={regen[job.id]}
                            className="flex items-center gap-1 text-[11px] text-gray-400 hover:text-gray-600 cursor-pointer disabled:opacity-40 transition-colors">
                            <RotateCcw size={11} /> {regen[job.id] ? "..." : "重生成"}
                          </button>
                        )}
                        {expanded === job.id
                          ? <ChevronUp size={13} className="text-gray-300 ml-1" />
                          : <ChevronDown size={13} className="text-gray-300 ml-1" />}
                      </div>
                    </td>
                  </tr>

                  {/* ── Expanded detail ── */}
                  {expanded === job.id && (
                    <tr className="border-b border-gray-100 bg-gray-50/50">
                      <td colSpan={7} className="px-6 py-5">
                        {isScriptReview(job) ? (
                          <ScriptReview job={job} onConfirm={loadJobs} />
                        ) : isReview(job) ? (
                          <ScreenshotReview job={job} onContinue={loadJobs} onCancel={loadJobs} />
                        ) : (
                          <div className="grid md:grid-cols-2 gap-6">
                            {/* Steps detail */}
                            <div className="space-y-3">
                              <h4 className="text-[11px] text-gray-400 font-semibold uppercase tracking-wide">步驟詳情</h4>
                              {STEPS.map(s => {
                                const val = job[`step_${s}` as keyof Job] as string;
                                const retryable = ["audio", "video"].includes(s) && val === "failed";
                                const rKey = `${job.id}-${s}`;
                                return (
                                  <div key={s} className="flex items-center gap-3">
                                    <div className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                      val === "done"    ? "bg-emerald-500" :
                                      val === "failed"  ? "bg-red-500" :
                                      val === "running" ? "bg-green-500 animate-pulse" : "bg-gray-200"}`} />
                                    <span className="text-sm text-gray-500 w-12">{STEP_LABELS[s]}</span>
                                    <span className={`text-xs font-mono ${
                                      val === "done"    ? "text-emerald-600" :
                                      val === "failed"  ? "text-red-500" :
                                      val === "running" ? "text-green-600" : "text-gray-300"}`}>{val}</span>
                                    {retryable && (
                                      <button onClick={() => handleRetryStep(job, s)} disabled={retrying[rKey]}
                                        className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 cursor-pointer disabled:opacity-40 transition-colors border border-amber-500/20">
                                        <RotateCcw size={9} /> {retrying[rKey] ? "重跑中..." : "重跑"}
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                              {job.tokens_used ? (
                                <div className="mt-1 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-100 text-xs text-gray-400">
                                  <span>Token</span>
                                  <span className="text-gray-500 font-mono">{job.tokens_used.toLocaleString()}</span>
                                  <span className="text-gray-300">≈ ${((job.tokens_used / 1_000_000) * 3).toFixed(4)}</span>
                                </div>
                              ) : null}
                              {job.error && (
                                <p className="text-xs text-red-600 bg-red-500/[0.08] border border-red-500/20 rounded-xl px-4 py-3">{job.error}</p>
                              )}
                            </div>

                            {/* Video preview */}
                            {job.status === "done" && (
                              <div className="space-y-3">
                                <h4 className="text-[11px] text-gray-400 font-semibold uppercase tracking-wide">影片預覽</h4>
                                <video controls className="w-full rounded-xl max-h-56 bg-black" src={apiClient.videoUrl(job.id)} />
                                <div className="flex gap-2 flex-wrap">
                                  <a href={apiClient.videoUrl(job.id)} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()}
                                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl bg-white border border-gray-200 text-gray-500 hover:text-gray-800 hover:border-gray-300 transition-colors cursor-pointer">
                                    <ExternalLink size={11} /> 外部預覽
                                  </a>
                                  {job.step_upload !== "done" && job.step_upload !== "uploading" && (
                                    <button onClick={e => handleUpload(e, job)} disabled={uploading[job.id]}
                                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl bg-green-600/10 border border-green-500/20 text-green-700 hover:bg-green-600/20 cursor-pointer disabled:opacity-40 transition-colors">
                                      <Upload size={11} /> {uploading[job.id] ? "上傳中..." : "上傳到平台"}
                                    </button>
                                  )}
                                  {job.step_upload === "done" && (
                                    <span className="flex items-center gap-1 text-xs text-emerald-600 px-3 py-1.5">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> 已上傳
                                    </span>
                                  )}
                                  <button onClick={e => handleRegenerate(e, job)} disabled={regen[job.id]}
                                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl bg-white border border-gray-200 text-gray-400 hover:text-gray-700 hover:border-gray-300 cursor-pointer disabled:opacity-40 transition-colors">
                                    <RotateCcw size={11} /> {regen[job.id] ? "生成中..." : "重新生成"}
                                  </button>
                                  <button onClick={e => handleCleanup(e, job)} disabled={cleaning[job.id]}
                                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl bg-white border border-gray-200 text-gray-300 hover:text-red-500/60 hover:border-red-500/20 cursor-pointer disabled:opacity-40 transition-colors">
                                    <Trash2 size={11} /> {cleaning[job.id] ? "清理中..." : "清理檔案"}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
