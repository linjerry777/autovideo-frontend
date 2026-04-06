"use client";
import { useState, useEffect } from "react";
import {
  Cloud, Monitor, RefreshCw, Check, ChevronDown,
  KeyRound, Mic2, Share2, Clock, FlaskConical,
} from "lucide-react";
import { apiClient } from "@/lib/api";

// ── Section card ────────────────────────────────────────────────────────────
function Section({ title, icon: Icon, children }: {
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <section className="glass rounded-2xl p-6 space-y-5">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-center flex-shrink-0">
          <Icon size={13} className="text-gray-500" />
        </div>
        <h2 className="font-semibold text-sm text-gray-700">{title}</h2>
      </div>
      {children}
    </section>
  );
}

// ── Input ────────────────────────────────────────────────────────────────────
function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="block text-xs text-gray-500 font-medium">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-gray-400">{hint}</p>}
    </div>
  );
}

const inputCls = "w-full bg-white border border-gray-200 hover:border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 placeholder:text-gray-300 focus:outline-none focus:border-green-500 transition-colors";

// ── Main ─────────────────────────────────────────────────────────────────────
export default function Settings() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saving, setSaving]     = useState(false);
  const [saved, setSaved]       = useState(false);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaError, setOllamaError]   = useState("");
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    apiClient.getSettings().then(setSettings).catch(() => {});
  }, []);

  const fetchOllamaModels = async (autoSelect = false, overrideUrl?: string) => {
    setOllamaError("");
    try {
      // 傳入當前設定的 URL（可能尚未存檔），讓後端直接用這個 URL 查 Ollama
      const proxyUrl = overrideUrl ?? settings.llm_proxy_url ?? "http://localhost:11434";
      const res = await apiClient.getLLMModels(proxyUrl);
      if (res.error) { setOllamaError(res.error); setOllamaModels([]); }
      else {
        setOllamaModels(res.models);
        if (autoSelect && res.models.length > 0) update("llm_model", res.models[0]);
      }
    } catch { setOllamaError("無法連線 Ollama"); }
  };

  const provider = settings.llm_provider ?? "claude";
  const update = (key: string, value: string) => setSettings(prev => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiClient.updateSettings(settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch { /* ignore */ }
    setSaving(false);
  };

  const platforms = (settings.platforms ?? "youtube,instagram").split(",");
  const togglePlatform = (p: string) => {
    const cur = platforms.includes(p) ? platforms.filter(x => x !== p) : [...platforms, p];
    update("platforms", cur.join(","));
  };

  const platformList = [
    { id: "youtube",   label: "YouTube" },
    { id: "instagram", label: "Instagram" },
    { id: "tiktok",    label: "TikTok" },
    { id: "threads",   label: "Threads" },
    { id: "facebook",  label: "Facebook" },
    { id: "x",         label: "X / Twitter" },
    { id: "linkedin",  label: "LinkedIn" },
    { id: "bluesky",   label: "Bluesky" },
  ];

  return (
    <div className="p-8 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">設定</h1>
        <p className="text-gray-500 text-sm mt-1">管理 AutoVideo 系統設定</p>
      </div>

      {/* ── AI 模型 ── */}
      <Section title="AI 模型" icon={Monitor}>
        {/* Provider */}
        <Field label="LLM 來源">
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: "claude", label: "Claude Proxy", desc: "需 claude-max-api-proxy", icon: Cloud },
              { id: "ollama", label: "Ollama 本地", desc: "離線，不消耗 Token", icon: Monitor },
            ].map(p => (
              <button key={p.id}
                onClick={() => {
                  update("llm_provider", p.id);
                  if (p.id === "ollama") {
                    const ollamaUrl = "http://localhost:11434";
                    update("llm_proxy_url", ollamaUrl);
                    fetchOllamaModels(true, ollamaUrl);
                  } else {
                    update("llm_proxy_url", "http://localhost:3456");
                  }
                }}
                className={`flex items-start gap-3 p-4 rounded-xl border text-left cursor-pointer transition-all duration-150
                  ${provider === p.id
                    ? "bg-green-500/[0.10] border-green-500/30 ring-1 ring-green-500/10"
                    : "bg-white border-gray-200 hover:border-gray-300 hover:bg-gray-50"}`}>
                <p.icon size={15} className={provider === p.id ? "text-green-600 mt-0.5" : "text-gray-400 mt-0.5"} />
                <div>
                  <p className={`text-sm font-medium ${provider === p.id ? "text-gray-900" : "text-gray-600"}`}>{p.label}</p>
                  <p className="text-[11px] text-gray-400 mt-0.5">{p.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </Field>

        {/* Model / URL */}
        {provider === "ollama" ? (
          <Field label="已安裝模型">
            <div className="flex items-center justify-between mb-2">
              <span />
              <button onClick={() => fetchOllamaModels(false, settings.llm_proxy_url)}
                className="flex items-center gap-1 text-[11px] text-green-600 hover:text-green-700 cursor-pointer transition-colors">
                <RefreshCw size={11} /> 重新整理
              </button>
            </div>
            {ollamaError ? (
              <p className="text-xs text-red-400 bg-red-500/[0.08] border border-red-500/20 rounded-xl px-4 py-3">{ollamaError}</p>
            ) : ollamaModels.length === 0 ? (
              <button onClick={() => fetchOllamaModels()}
                className="w-full py-3 text-xs text-gray-400 border border-dashed border-gray-200 rounded-xl hover:border-gray-300 hover:text-gray-600 cursor-pointer transition-colors">
                點擊載入模型清單
              </button>
            ) : (
              <div className="space-y-1.5">
                {ollamaModels.map(m => (
                  <button key={m} onClick={() => update("llm_model", m)}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl border text-sm cursor-pointer transition-all
                      ${settings.llm_model === m
                        ? "bg-green-50 border-green-200 text-gray-900 ring-1 ring-green-500/10"
                        : "bg-white border-gray-200 text-gray-500 hover:border-gray-300 hover:bg-gray-50"}`}>
                    <span className="font-mono text-xs">{m}</span>
                    {settings.llm_model === m && <Check size={13} className="text-green-600" />}
                  </button>
                ))}
              </div>
            )}
          </Field>
        ) : (
          <Field label="Proxy URL">
            <input value={settings.llm_proxy_url ?? "http://localhost:3456"}
              onChange={e => update("llm_proxy_url", e.target.value)}
              className={`${inputCls} font-mono text-xs`} />
          </Field>
        )}

        {/* Status */}
        <div className="flex items-center gap-2 pt-1">
          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${provider === "ollama" ? "bg-emerald-500" : "bg-green-500"}`} />
          <span className="text-xs text-gray-400">
            目前：{provider === "ollama"
              ? `Ollama / ${settings.llm_model ?? "qwen2.5:14b"}`
              : `Claude Proxy / ${settings.llm_model ?? "claude-sonnet-4-6"}`}
          </span>
        </div>
      </Section>

      {/* ── 語音設定 ── */}
      <Section title="語音設定" icon={Mic2}>
        <Field label="Fish Audio Voice ID">
          <input value={settings.voice_id ?? ""} onChange={e => update("voice_id", e.target.value)}
            placeholder="95d2e56952b446189d6160a821a08707"
            className={`${inputCls} font-mono`} />
        </Field>
      </Section>

      {/* ── 發布平台 ── */}
      <Section title="發布平台" icon={Share2}>
        <div className="grid grid-cols-2 gap-2">
          {platformList.map(({ id, label }) => {
            const active = platforms.includes(id);
            return (
              <button key={id} onClick={() => togglePlatform(id)}
                className={`flex items-center justify-between px-4 py-3 rounded-xl border cursor-pointer transition-all duration-150
                  ${active
                    ? "bg-green-500/[0.10] border-green-500/25 ring-1 ring-green-500/10"
                    : "bg-white border-gray-200 hover:border-gray-300 hover:bg-gray-50"}`}>
                <span className={`text-sm font-medium ${active ? "text-gray-800" : "text-gray-400"}`}>{label}</span>
                <div className={`w-9 h-5 rounded-full transition-colors flex-shrink-0 ${active ? "bg-green-600" : "bg-gray-100"}`}>
                  <div className={`w-3.5 h-3.5 bg-white rounded-full m-0.5 transition-transform ${active ? "translate-x-4" : "translate-x-0"}`} />
                </div>
              </button>
            );
          })}
        </div>
      </Section>

      {/* ── 內容來源 ── */}
      <Section title="內容來源" icon={ChevronDown}>
        <Field label="X 搜尋關鍵字" hint="用空白分隔多個關鍵字">
          <input value={settings.x_keywords ?? "AI artificial intelligence"}
            onChange={e => update("x_keywords", e.target.value)}
            className={inputCls} />
        </Field>
      </Section>

      {/* ── 自動排程 ── */}
      <Section title="自動排程" icon={Clock}>
        <div className="flex items-end gap-4">
          <Field label="每日執行時間">
            <div className="flex items-center gap-2">
              <select value={settings.schedule_hour ?? "8"} onChange={e => update("schedule_hour", e.target.value)}
                className={`${inputCls} w-auto cursor-pointer`}>
                {Array.from({ length: 24 }, (_, i) => (
                  <option key={i} value={i} className="bg-white">{String(i).padStart(2, "0")}</option>
                ))}
              </select>
              <span className="text-gray-400 text-lg">:</span>
              <select value={settings.schedule_minute ?? "0"} onChange={e => update("schedule_minute", e.target.value)}
                className={`${inputCls} w-auto cursor-pointer`}>
                {[0, 15, 30, 45].map(m => (
                  <option key={m} value={m} className="bg-white">{String(m).padStart(2, "0")}</option>
                ))}
              </select>
            </div>
          </Field>

          <Field label="Dry Run 模式">
            <button onClick={() => update("dry_run", settings.dry_run === "true" ? "false" : "true")}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm cursor-pointer transition-all
                ${settings.dry_run === "true"
                  ? "bg-amber-500/10 border-amber-500/25 text-amber-600 ring-1 ring-amber-500/10"
                  : "bg-white border-gray-200 text-gray-400 hover:border-gray-300"}`}>
              <FlaskConical size={14} />
              {settings.dry_run === "true" ? "測試模式 開" : "測試模式 關"}
            </button>
          </Field>
        </div>
      </Section>

      {/* ── API 金鑰 ── */}
      <Section title="API 金鑰" icon={KeyRound}>
        {[
          { key: "fish_audio_key", label: "Fish Audio API Key" },
          { key: "unsplash_key",   label: "Unsplash API Key（截圖備案用）" },
        ].map(({ key, label }) => (
          <Field key={key} label={label}>
            <div className="relative">
              <input
                type={showKeys[key] ? "text" : "password"}
                value={settings[key] ?? ""}
                onChange={e => update(key, e.target.value)}
                placeholder="••••••••••••••••"
                className={`${inputCls} font-mono pr-20`} />
              <button
                type="button"
                onClick={() => setShowKeys(s => ({ ...s, [key]: !s[key] }))}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-gray-300 hover:text-gray-600 cursor-pointer transition-colors px-1">
                {showKeys[key] ? "隱藏" : "顯示"}
              </button>
            </div>
          </Field>
        ))}
      </Section>

      {/* ── Save ── */}
      <button onClick={handleSave} disabled={saving}
        className={`w-full py-3.5 rounded-2xl font-semibold text-sm transition-all duration-200 cursor-pointer flex items-center justify-center gap-2
          ${saving
            ? "bg-green-600/30 text-green-600 cursor-wait"
            : saved
              ? "bg-emerald-600 hover:bg-emerald-700 text-white"
              : "bg-green-600 hover:bg-green-700 text-white glow-sm"}`}>
        {saving
          ? <><span className="w-4 h-4 border-2 border-green-600/40 border-t-transparent rounded-full animate-spin" /> 儲存中...</>
          : saved
            ? <><Check size={15} /> 已儲存</>
            : "儲存設定"}
      </button>
    </div>
  );
}
