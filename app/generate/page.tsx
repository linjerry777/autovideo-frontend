"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { apiClient, type Job, type RawNewsItem, type NewsItem, type NewsSource } from "@/lib/api";

const STEP_LABELS: Record<string, string> = {
  news: "抓新聞", screenshot: "審核腳本", audio: "語音", video: "影片", upload: "上傳",
};
const STEPS = ["news", "screenshot", "audio", "video", "upload"] as const;

function StepDot({ status }: { status: string }) {
  if (status === "done")
    return <span className="w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0"><svg viewBox="0 0 24 24" fill="white" className="w-3 h-3"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" /></svg></span>;
  if (status === "running")
    return <span className="w-5 h-5 rounded-full border-2 border-green-500 border-t-transparent animate-spin flex-shrink-0" />;
  if (status === "script_review")
    return <span className="w-5 h-5 rounded-full bg-yellow-500 flex items-center justify-center text-black text-xs font-bold flex-shrink-0">?</span>;
  if (status === "failed")
    return <span className="w-5 h-5 rounded-full bg-red-500 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">!</span>;
  return <span className="w-5 h-5 rounded-full border border-gray-200 bg-gray-50 flex-shrink-0" />;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    done:      ["bg-emerald-500/10 text-emerald-600 border-emerald-500/20 ring-1 ring-emerald-500/10", "完成"],
    running:   ["bg-green-500/10 text-green-700 border-green-500/20 ring-1 ring-green-500/10",        "執行中"],
    failed:    ["bg-red-500/10 text-red-600 border-red-500/20 ring-1 ring-red-500/10",                "失敗"],
    queued:    ["bg-amber-500/10 text-amber-600 border-amber-500/20 ring-1 ring-amber-500/10",        "排隊中"],
    cancelled: ["bg-zinc-500/10 text-zinc-500 border-zinc-500/20 ring-1 ring-zinc-500/10",            "已取消"],
  };
  const [cls, label] = map[status] ?? ["bg-gray-50 text-gray-400 border-gray-200", status];
  return <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${cls}`}>{label}</span>;
}

// ── Script Review ──────────────────────────────────────────────────────────

function ScriptReview({
  items, onConfirm, onCancel, loading,
}: {
  items: NewsItem[];
  onConfirm: (items: NewsItem[]) => void;
  onCancel: () => void;
  loading: boolean;
}) {
  const [editing, setEditing] = useState<NewsItem[]>(items);
  useEffect(() => { setEditing(items); }, [items]);

  const update = (i: number, field: keyof NewsItem, val: string) =>
    setEditing(prev => prev.map((x, j) => j === i ? { ...x, [field]: val } : x));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-medium text-sm text-gray-600">腳本審核</h2>
          <p className="text-xs text-gray-400 mt-0.5">確認或調整 AI 生成的腳本內容</p>
        </div>
        <div className="flex gap-2">
          <button onClick={onCancel}
            className="px-3 py-1.5 rounded-lg text-xs text-red-500 border border-red-500/20 hover:bg-red-500/10 cursor-pointer transition-colors">
            取消任務
          </button>
          <button onClick={() => onConfirm(editing)} disabled={loading}
            className="px-4 py-1.5 rounded-lg text-xs font-medium bg-green-600 hover:bg-green-700 text-white cursor-pointer transition-colors disabled:opacity-50">
            {loading ? "處理中..." : "確認腳本，開始生成"}
          </button>
        </div>
      </div>
      <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
        {editing.map((item, i) => (
          <div key={i} className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-green-500/20 text-green-700 text-[10px] flex items-center justify-center font-bold flex-shrink-0">{i + 1}</span>
              <span className="text-xs text-gray-400 truncate">{item.source_name}</span>
              {item.og_image && (
                <img src={item.og_image} alt="" className="ml-auto w-10 h-7 object-cover rounded flex-shrink-0" />
              )}
            </div>
            {(["hook", "title", "summary", "script"] as const).map(field => (
              <div key={field}>
                <label className="text-[10px] text-gray-400 uppercase tracking-wide mb-1 block">
                  {field === "hook" ? "鉤子" : field === "title" ? "標題" : field === "summary" ? "摘要" : "旁白腳本"}
                </label>
                {field === "script" ? (
                  <textarea value={item[field]} onChange={e => update(i, field, e.target.value)} rows={3}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 focus:outline-none focus:border-green-500 resize-none" />
                ) : (
                  <input value={item[field]} onChange={e => update(i, field, e.target.value)}
                    className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 focus:outline-none focus:border-green-500" />
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────

type UIStep = "idle" | "fetching" | "selecting" | "generating";

export default function GeneratePage() {
  const [step, setStep]             = useState<UIStep>("idle");
  const [topic, setTopic]           = useState("");
  const [newsLang, setNewsLang]     = useState<"zh-TW" | "zh-CN" | "en">("zh-TW");
  const [allSources, setAllSources] = useState<NewsSource[]>([]);
  const [selectedSources, setSelectedSources] = useState<Set<string>>(new Set());
  const [platforms, setPlatforms]   = useState<Record<string, boolean>>({ youtube: true, instagram: true });
  const [error, setError]           = useState("");
  const [newsItems, setNewsItems]   = useState<RawNewsItem[]>([]);
  const [checked, setChecked]       = useState<Set<number>>(new Set());
  const [fromCache, setFromCache]   = useState(false);
  const [activeJob, setActiveJob]   = useState<Job | null>(null);
  const [scriptItems, setScriptItems] = useState<NewsItem[]>([]);
  const [confirmingScript, setConfirmingScript] = useState(false);

  const cancelledRef   = useRef<Set<number>>(new Set());
  const activeJobIdRef = useRef<number | null>(null);
  const stepRef        = useRef<UIStep>("idle");

  useEffect(() => { activeJobIdRef.current = activeJob?.id ?? null; }, [activeJob?.id]);
  useEffect(() => { stepRef.current = step; }, [step]);

  // ── Background refresh for dashboard stats ────────────────────────────
  const refresh = useCallback(async () => {
    const cur = stepRef.current;
    if (cur === "fetching" || cur === "selecting" || cur === "generating") return;
    try {
      const jobs = await apiClient.listJobs(5);
      const curId = activeJobIdRef.current;
      if (curId) {
        const updated = jobs.find((x: Job) => x.id === curId);
        if (updated) setActiveJob(updated as Job);
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  useEffect(() => {
    apiClient.getSettings().then(s => {
      if (s.platforms) {
        const map: Record<string, boolean> = {};
        s.platforms.split(",").filter(Boolean).forEach((p: string) => { map[p] = true; });
        setPlatforms(map);
      }
    }).catch(() => {});
    apiClient.getNewsSources().then(({ sources, defaults }) => {
      setAllSources(sources);
      setSelectedSources(new Set(defaults));
    }).catch(() => {});
  }, []);

  // ── Pipeline orchestration ───────────────────────────────────────────
  const runPipeline = useCallback(async (jobId: number) => {
    // TTS
    setActiveJob(prev => prev ? { ...prev, step_audio: "running" } as Job : null);
    try {
      await apiClient.runTTS(jobId);
      setActiveJob(prev => prev ? { ...prev, step_audio: "done" } as Job : null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setActiveJob(prev => prev ? { ...prev, step_audio: "failed", status: "failed", error: msg } as Job : null);
      setError(`語音生成失敗：${msg}`);
      return;
    }

    // Compose
    setActiveJob(prev => prev ? { ...prev, step_video: "running" } as Job : null);
    try {
      const composeResult = await apiClient.runCompose(jobId);

      if (composeResult.status === "processing" && composeResult.ffmpeg_job_id) {
        // Poll until done
        const ffmpegJobId = composeResult.ffmpeg_job_id;
        let done = false;
        while (!done) {
          await new Promise(r => setTimeout(r, 5000));
          const status = await apiClient.getComposeStatus(jobId, ffmpegJobId);
          if (status.status === "done") {
            setActiveJob(prev => prev ? { ...prev, step_video: "done", output_url: status.output_url } as Job : null);
            done = true;
          } else if (status.status === "error") {
            throw new Error(status.error ?? "影片合成失敗");
          }
        }
      } else if (composeResult.status === "done") {
        setActiveJob(prev => prev ? { ...prev, step_video: "done", output_url: composeResult.output_url } as Job : null);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setActiveJob(prev => prev ? { ...prev, step_video: "failed", status: "failed", error: msg } as Job : null);
      setError(`影片合成失敗：${msg}`);
      return;
    }

    // Upload
    setActiveJob(prev => prev ? { ...prev, step_upload: "running" } as Job : null);
    try {
      await apiClient.runUpload(jobId);
      setActiveJob(prev => prev ? { ...prev, step_upload: "done", status: "done" } as Job : null);
      setNewsItems([]); setScriptItems([]); refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setActiveJob(prev => prev ? { ...prev, step_upload: "failed", error: msg } as Job : null);
      setError(`上傳失敗：${msg}`);
    }
  }, [refresh]);

  // ── Actions ──────────────────────────────────────────────────────────
  const handleFetchNews = async () => {
    setStep("fetching"); setError(""); setNewsItems([]); setChecked(new Set());
    try {
      const res = await apiClient.fetchNews(topic || undefined, newsLang, [...selectedSources]);
      setNewsItems(res.items);
      setFromCache(res.from_cache);
      setStep("selecting");
    } catch (e) {
      setError(e instanceof Error ? e.message : "抓取新聞失敗");
      setStep("idle");
    }
  };

  const handleGenerate = async () => {
    if (checked.size === 0) return;
    setError("");
    const chosen   = Object.entries(platforms).filter(([, v]) => v).map(([k]) => k);
    const selected = newsItems.filter((_, i) => checked.has(i));

    setStep("generating");
    setActiveJob({
      id: 0, date: new Date().toISOString().split("T")[0], status: "running",
      step_news: "running", step_screenshot: "pending",
      step_audio: "pending", step_video: "pending", step_upload: "pending",
      platforms: chosen.join(","), triggered_by: "manual",
      lang: newsLang, created_at: new Date().toISOString(),
    });

    try {
      const result = await apiClient.triggerJob({
        topic: topic || undefined,
        lang: newsLang,
        platforms: chosen,
        selected_news: selected,
      });

      setActiveJob({
        id: result.job_id,
        date: result.date,
        status: result.status,
        step_news: result.step_news,
        step_screenshot: result.step_screenshot,
        step_audio: "pending",
        step_video: "pending",
        step_upload: "pending",
        platforms: chosen.join(","),
        triggered_by: "manual",
        lang: newsLang,
        created_at: new Date().toISOString(),
      });
      setScriptItems(result.news_items);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "啟動失敗，請重試";
      setError(msg);
      setStep("selecting");
      setActiveJob(null);
    }
  };

  const handleCancel = async () => {
    if (!activeJob?.id) { setStep("idle"); setActiveJob(null); setScriptItems([]); return; }
    if (!confirm("確定要取消此任務？")) return;
    const jobId = activeJob.id;
    cancelledRef.current.add(jobId);
    try { if (jobId > 0) await apiClient.cancelJob(jobId); } catch { /* ignore */ }
    setStep("idle"); setActiveJob(null); setScriptItems([]);
    setTimeout(() => { cancelledRef.current.delete(jobId); }, 10000);
  };

  const handleConfirmScript = async (items: NewsItem[]) => {
    if (!activeJob?.id) return;
    setConfirmingScript(true);
    try {
      await apiClient.confirmScript(activeJob.id, items);
      setScriptItems([]);
      setActiveJob(prev => prev ? { ...prev, step_screenshot: "done" } as Job : null);
      await runPipeline(activeJob.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "確認腳本失敗");
    } finally {
      setConfirmingScript(false);
    }
  };

  const toggleCheck = (i: number) =>
    setChecked(prev => { const s = new Set(prev); s.has(i) ? s.delete(i) : s.add(i); return s; });

  // ── Derived ──────────────────────────────────────────────────────────
  const isScriptReview = step === "generating" && activeJob?.step_screenshot === "script_review" && scriptItems.length > 0;

  // ── Render ───────────────────────────────────────────────────────────
  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">生成新影片</h1>
        <p className="text-gray-500 text-sm mt-1">選擇新聞主題並啟動 AI 影片生成流程</p>
      </div>

      {error && (
        <div className="flex items-start gap-3 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
          <span className="text-red-400 mt-0.5 flex-shrink-0">⚠</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-red-300">{error}</p>
            <p className="text-xs text-red-400/60 mt-1">請至「設定」頁確認 API Key 已填入</p>
          </div>
          <button onClick={() => setError("")} className="text-red-400/60 hover:text-red-400 cursor-pointer text-sm flex-shrink-0">✕</button>
        </div>
      )}

      <div className="grid lg:grid-cols-5 gap-6">
        {/* ── Left: config ── */}
        <div className="lg:col-span-2 glass rounded-2xl p-6 space-y-5">
          <h2 className="font-semibold text-xs text-gray-400 uppercase tracking-widest">生成設定</h2>

          <div>
            <label className="text-xs text-gray-500 mb-2 block">主題（可選）</label>
            <input value={topic} onChange={e => setTopic(e.target.value)}
              placeholder="例：AI 最新突破、OpenAI..."
              disabled={step === "fetching" || step === "generating"}
              className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2.5 text-sm text-gray-800 placeholder:text-gray-300 focus:outline-none focus:border-green-500 transition-colors disabled:opacity-40" />
          </div>

          <div>
            <label className="text-xs text-gray-500 mb-2 block">新聞語言</label>
            <div className="flex gap-2">
              {([ ["zh-TW","繁中"],["zh-CN","簡中"],["en","英文"] ] as const).map(([val, lbl]) => (
                <button key={val} onClick={() => setNewsLang(val)}
                  disabled={step === "fetching" || step === "generating"}
                  className={`flex-1 py-1.5 rounded-lg border text-xs font-medium transition-all cursor-pointer disabled:opacity-40
                    ${newsLang === val ? "bg-green-600/20 border-green-500/40 text-green-700" : "bg-white border-gray-200 text-gray-400 hover:border-gray-300"}`}>
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-gray-500 mb-3 block">發布平台</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: "youtube", label: "YouTube" }, { id: "instagram", label: "Instagram" },
                { id: "tiktok", label: "TikTok" }, { id: "threads", label: "Threads" },
                { id: "facebook", label: "Facebook" }, { id: "x", label: "X (Twitter)" },
                { id: "linkedin", label: "LinkedIn" }, { id: "bluesky", label: "Bluesky" },
              ].map(({ id, label }) => (
                <button key={id}
                  onClick={() => setPlatforms(prev => ({ ...prev, [id]: !prev[id] }))}
                  disabled={step === "fetching" || step === "generating"}
                  className={`py-2 rounded-lg border text-xs font-medium transition-all cursor-pointer disabled:opacity-40
                    ${platforms[id] ? "bg-green-600/20 border-green-500/40 text-green-700" : "bg-white border-gray-200 text-gray-400 hover:border-gray-300"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {allSources.length > 0 && (
            <div>
              <label className="text-xs text-gray-500 mb-3 block">新聞來源</label>
              <div className="grid grid-cols-2 gap-1.5">
                {allSources.map(src => (
                  <button key={src.id}
                    onClick={() => setSelectedSources(prev => {
                      const s = new Set(prev); s.has(src.id) ? s.delete(src.id) : s.add(src.id); return s;
                    })}
                    disabled={step === "fetching" || step === "generating"}
                    className={`flex items-center gap-1.5 py-1.5 px-2 rounded-lg border text-xs transition-all cursor-pointer disabled:opacity-40
                      ${selectedSources.has(src.id) ? "bg-green-600/20 border-green-500/40 text-green-700" : "bg-white border-gray-200 text-gray-400 hover:border-gray-300"}`}>
                    <span>{src.icon}</span><span className="truncate">{src.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Action buttons */}
          {step === "idle" && (
            <button onClick={handleFetchNews} disabled={selectedSources.size === 0}
              className="w-full py-3 rounded-xl font-medium text-sm bg-green-600 hover:bg-green-700 text-white transition-all cursor-pointer disabled:opacity-40">
              取得新聞
            </button>
          )}
          {step === "fetching" && (
            <div className="flex items-center justify-center gap-3 py-3">
              <span className="w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-gray-500">抓取中...</p>
            </div>
          )}
          {step === "selecting" && (
            <div className="flex gap-2">
              <button onClick={handleFetchNews}
                className="flex-none px-4 py-2.5 rounded-xl text-xs text-gray-400 border border-gray-200 hover:border-gray-300 cursor-pointer transition-colors">
                重新抓取
              </button>
              <button onClick={handleGenerate} disabled={checked.size === 0}
                className="flex-1 py-2.5 rounded-xl font-medium text-sm bg-green-600 hover:bg-green-700 text-white transition-all cursor-pointer disabled:opacity-40">
                生成（{checked.size} 則）
              </button>
            </div>
          )}
          {step === "generating" && (
            <div className="flex items-center gap-3 py-3 px-4 rounded-xl bg-green-500/[0.08] border border-green-500/20">
              <div className="relative w-4 h-4 flex-shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-40" />
                <span className="relative inline-flex rounded-full h-4 w-4 bg-green-600 items-center justify-center">
                  <span className="w-1.5 h-1.5 bg-white rounded-full" />
                </span>
              </div>
              <p className="text-sm text-green-700 flex-1 truncate font-medium">
                {isScriptReview ? "等待腳本確認..." : "影片生成中..."}
              </p>
              <button onClick={handleCancel}
                className="text-xs text-red-500/70 hover:text-red-500 cursor-pointer flex-shrink-0 transition-colors">
                取消
              </button>
            </div>
          )}
        </div>

        {/* ── Right: dynamic panel ── */}
        <div className="lg:col-span-3 glass rounded-2xl p-6 min-h-[420px]">

          {step === "fetching" && (
            <div className="flex flex-col items-center justify-center h-64 gap-4">
              <div className="relative">
                <span className="w-10 h-10 border-2 border-gray-100 rounded-full absolute" />
                <span className="w-10 h-10 border-2 border-green-500 border-t-transparent rounded-full animate-spin block" />
              </div>
              <div className="text-center">
                <p className="text-sm text-gray-600 font-medium">正在搜尋新聞中...</p>
                <p className="text-xs text-gray-400 mt-1">從多個來源並行抓取，約需 5–15 秒</p>
              </div>
            </div>
          )}

          {step === "selecting" && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-xs text-gray-400 uppercase tracking-widest">選擇新聞</h2>
                <div className="flex items-center gap-2">
                  {fromCache && (
                    <span className="text-[10px] text-gray-400 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-full">快取</span>
                  )}
                  <span className="text-xs text-gray-400">已選 {checked.size} / {newsItems.length}</span>
                </div>
              </div>
              <div className="space-y-1.5 max-h-[520px] overflow-y-auto pr-1">
                {newsItems.map((item, i) => (
                  <button key={i} onClick={() => toggleCheck(i)}
                    className={`w-full text-left rounded-lg border px-3 py-2.5 transition-all cursor-pointer
                      ${checked.has(i) ? "bg-green-50 border-green-200" : "border-gray-200 bg-white hover:border-green-200 hover:bg-green-50/30"}`}>
                    <div className="flex items-center gap-2.5">
                      <span className={`w-4 h-4 rounded flex-shrink-0 border-2 flex items-center justify-center transition-colors
                        ${checked.has(i) ? "bg-green-600 border-green-500" : "border-gray-300"}`}>
                        {checked.has(i) && <svg viewBox="0 0 24 24" fill="white" className="w-2.5 h-2.5"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" /></svg>}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm leading-snug truncate ${checked.has(i) ? "text-gray-800" : "text-gray-500"}`}>
                          {item.title}
                        </p>
                        <p className="text-[11px] text-gray-400 mt-0.5">{item.source}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Script review */}
          {isScriptReview && (
            <ScriptReview
              items={scriptItems}
              onConfirm={handleConfirmScript}
              onCancel={handleCancel}
              loading={confirmingScript}
            />
          )}

          {/* Pipeline progress */}
          {(step === "idle" || (step === "generating" && !isScriptReview)) && (
            <>
              <h2 className="font-semibold text-xs text-gray-400 uppercase tracking-widest mb-5">
                {activeJob ? `流程進度 — ${activeJob.date}` : "流程狀態"}
              </h2>
              {activeJob ? (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <StatusBadge status={activeJob.status} />
                    {activeJob.topic && <span className="text-xs text-gray-400">主題：{activeJob.topic}</span>}
                  </div>
                  <div className="relative pl-2">
                    <div className="absolute left-4 top-4 bottom-4 w-px bg-gray-100" />
                    {STEPS.map(s => {
                      const val = (activeJob[`step_${s}` as keyof Job] as string) || "pending";
                      return (
                        <div key={s} className="flex items-center gap-4 py-3 relative z-10">
                          <StepDot status={val} />
                          <div className="flex-1 flex items-center justify-between">
                            <span className={`text-sm ${val === "done" ? "text-emerald-600" : val === "running" ? "text-green-600" : val === "failed" ? "text-red-500" : "text-gray-400"}`}>
                              {STEP_LABELS[s]}
                            </span>
                            <span className="text-xs text-gray-300">{val}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {activeJob.status === "done" && activeJob.output_url && (
                    <div className="mt-4 space-y-3">
                      <video controls className="w-full rounded-lg bg-black max-h-52" src={activeJob.output_url} />
                      <div className="flex gap-2">
                        <a href={activeJob.output_url} download
                          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-gray-50 border border-gray-200 text-gray-600 text-xs hover:bg-gray-100 transition-colors cursor-pointer">
                          ⬇ 下載影片
                        </a>
                        {activeJob.step_upload === "done" ? (
                          <div className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs">
                            ✓ 已上傳
                          </div>
                        ) : null}
                      </div>
                      {activeJob.platforms && (
                        <p className="text-[10px] text-gray-300 text-center">
                          發布平台：{activeJob.platforms.split(",").join(" · ")}
                        </p>
                      )}
                    </div>
                  )}

                  {activeJob.status === "failed" && activeJob.error && (
                    <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200">
                      <p className="text-xs text-red-600">{activeJob.error}</p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-48 gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-center">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-7 h-7 text-gray-300">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10l4.553-2.069A1 1 0 0121 8.882v6.236a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
                    </svg>
                  </div>
                  <div className="text-center">
                    <p className="text-sm text-gray-400 font-medium">尚未開始</p>
                    <p className="text-xs text-gray-300 mt-1">在左側選擇設定並點「取得新聞」</p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
