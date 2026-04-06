"use client";
import { useState, useEffect, useCallback } from "react";
import {
  Plus, Link2, Trash2, RefreshCw, ExternalLink,
  Copy, CheckCircle2, X, AlertCircle, Wifi, WifiOff,
  ShieldCheck,
} from "lucide-react";
import { apiClient } from "@/lib/api";

// ── Platform SVG icons (Simple Icons paths) ─────────────────────────────────
const PLATFORM_META: Record<string, { label: string; color: string; bg: string; abbr: string }> = {
  tiktok:    { label: "TikTok",    color: "text-gray-900",    bg: "bg-gray-100",        abbr: "TT" },
  instagram: { label: "Instagram", color: "text-pink-600",    bg: "bg-pink-50",         abbr: "IG" },
  youtube:   { label: "YouTube",   color: "text-red-600",     bg: "bg-red-50",          abbr: "YT" },
  facebook:  { label: "Facebook",  color: "text-blue-600",    bg: "bg-blue-50",         abbr: "FB" },
  x:         { label: "X",         color: "text-gray-700",    bg: "bg-gray-100",        abbr: "X" },
  threads:   { label: "Threads",   color: "text-gray-700",    bg: "bg-gray-100",        abbr: "Th" },
  linkedin:  { label: "LinkedIn",  color: "text-sky-700",     bg: "bg-sky-50",          abbr: "Li" },
  bluesky:   { label: "Bluesky",   color: "text-sky-700",     bg: "bg-sky-50",          abbr: "BS" },
  pinterest: { label: "Pinterest", color: "text-red-600",     bg: "bg-red-50",          abbr: "Pi" },
};

// ── Types ────────────────────────────────────────────────────────────────────
interface SocialInfo {
  display_name: string;
  handle: string;
  social_images: string | null;
  reauth_required: boolean;
}
interface UpAccount {
  username: string;
  social_accounts: Record<string, SocialInfo | "">;
  created_at: string;
  blocked: boolean;
}
interface LinkInfo { url: string; expires_at?: string; name: string }

// ── Account Card ─────────────────────────────────────────────────────────────
function AccountCard({
  acc, isAdmin, onLink, onDelete, linkLoading, deleting,
}: {
  acc: UpAccount; isAdmin: boolean;
  onLink: () => void; onDelete: () => void;
  linkLoading: boolean; deleting: boolean;
}) {
  const connected = Object.entries(acc.social_accounts)
    .filter(([, v]) => v && typeof v === "object") as [string, SocialInfo][];

  return (
    <div className="flex items-start gap-4 px-6 py-5 group">
      {/* Avatar */}
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm flex-shrink-0 select-none
        ${isAdmin ? "bg-green-500/25 text-green-700 ring-1 ring-green-500/30" : "bg-gray-100 text-gray-500"}`}>
        {acc.username.slice(0, 1).toUpperCase()}
      </div>

      <div className="flex-1 min-w-0">
        {/* Name + badges */}
        <div className="flex items-center gap-2 flex-wrap mb-2">
          <span className="text-sm font-semibold text-gray-800">{acc.username}</span>
          {isAdmin && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-green-500/15 text-green-700 border border-green-500/20">
              <ShieldCheck size={9} /> 管理員
            </span>
          )}
          {acc.blocked && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-red-500/10 text-red-400 border border-red-500/20">
              <AlertCircle size={9} /> 封鎖
            </span>
          )}
        </div>

        {/* Connected platforms */}
        {connected.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {connected.map(([platform, detail]) => {
              const meta = PLATFORM_META[platform];
              return (
                <div key={platform} title={detail.reauth_required ? "需要重新授權" : (detail.handle || detail.display_name)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-colors
                    ${detail.reauth_required
                      ? "bg-amber-500/[0.08] border-amber-500/20"
                      : `${meta?.bg ?? "bg-gray-50"} border-gray-200`}`}>
                  {detail.social_images ? (
                    <img src={detail.social_images} alt={platform}
                      className="w-4 h-4 rounded-full object-cover flex-shrink-0" />
                  ) : (
                    <span className={`text-[11px] font-bold flex-shrink-0 ${meta?.color ?? "text-gray-400"}`}>
                      {meta?.abbr ?? platform[0].toUpperCase()}
                    </span>
                  )}
                  <span className="text-[11px] text-gray-600 max-w-[72px] truncate">
                    {detail.display_name || detail.handle}
                  </span>
                  {detail.reauth_required && (
                    <AlertCircle size={9} className="text-amber-400 flex-shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-gray-300 italic">尚未綁定任何社群帳號</p>
        )}

        <p className="text-[10px] text-gray-300 mt-2">
          建立 {new Date(acc.created_at).toLocaleDateString("zh-TW")} · {connected.length} 個平台
        </p>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={onLink} disabled={linkLoading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-green-500/10 border border-green-500/20 text-green-700 hover:bg-green-500/20 transition-colors cursor-pointer disabled:opacity-40">
          {linkLoading
            ? <><span className="w-3 h-3 border border-green-600/40 border-t-transparent rounded-full animate-spin" /> 產生中...</>
            : <><Link2 size={11} /> 綁定連結</>}
        </button>
        {!isAdmin && (
          <button onClick={onDelete} disabled={deleting}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs text-red-400/50 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/15 transition-colors cursor-pointer disabled:opacity-40">
            {deleting ? <span className="w-3 h-3 border border-red-400/40 border-t-transparent rounded-full animate-spin" /> : <Trash2 size={11} />}
          </button>
        )}
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function AccountsPage() {
  const [accounts, setAccounts]     = useState<UpAccount[]>([]);
  const [apiStatus, setApiStatus]   = useState<{ ok: boolean; email?: string; plan?: string } | null>(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState("");
  const [adminProfile, setAdminProfile] = useState("yt");

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName]       = useState("");
  const [newEmail, setNewEmail]     = useState("");
  const [creating, setCreating]     = useState(false);
  const [createError, setCreateError] = useState("");

  const [linkInfo, setLinkInfo]       = useState<LinkInfo | null>(null);
  const [linkLoading, setLinkLoading] = useState<string | null>(null);
  const [deleting, setDeleting]       = useState<string | null>(null);

  const [statusId, setStatusId]         = useState("");
  const [statusResult, setStatusResult] = useState<Record<string, unknown> | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [me, list, settings] = await Promise.all([
        apiClient.verifyUploadPostKey().catch(() => null),
        apiClient.listAccounts().catch(() => ({ users: [] })),
        apiClient.getSettings().catch(() => ({})),
      ]);
      if (me?.success) setApiStatus({ ok: true, email: me.email, plan: me.plan });
      else setApiStatus({ ok: false });
      setAccounts((list?.users ?? []) as UpAccount[]);
      if (settings?.upload_post_profile) setAdminProfile(settings.upload_post_profile);
    } catch (e) {
      setError(e instanceof Error ? e.message : "載入失敗");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async () => {
    if (!newName.trim()) { setCreateError("請填寫帳號名稱"); return; }
    setCreating(true); setCreateError("");
    try {
      await apiClient.createAccount(newEmail, newName.trim());
      setShowCreate(false); setNewName(""); setNewEmail("");
      await load();
    } catch (e) { setCreateError(e instanceof Error ? e.message : "建立失敗"); }
    finally { setCreating(false); }
  };

  const handleLink = async (acc: UpAccount) => {
    setLinkLoading(acc.username);
    try {
      const res = await apiClient.generateAccountLink(acc.username);
      setLinkInfo({ url: res.url, expires_at: res.duration, name: acc.username });
    } catch (e) { alert(`產生連結失敗：${e instanceof Error ? e.message : e}`); }
    finally { setLinkLoading(null); }
  };

  const handleDelete = async (username: string) => {
    if (!confirm(`確定要刪除帳號「${username}」？此操作不可逆`)) return;
    setDeleting(username);
    try { await apiClient.deleteAccount(username); await load(); }
    catch (e) { alert(`刪除失敗：${e instanceof Error ? e.message : e}`); }
    finally { setDeleting(null); }
  };

  const handleCheckStatus = async () => {
    if (!statusId.trim()) return;
    setCheckingStatus(true); setStatusResult(null);
    try { setStatusResult(await apiClient.getUploadStatus(statusId.trim())); }
    catch (e) { alert(`查詢失敗：${e instanceof Error ? e.message : e}`); }
    finally { setCheckingStatus(false); }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const inputCls = "w-full bg-white border border-gray-200 hover:border-gray-300 rounded-xl px-3.5 py-2.5 text-sm text-gray-800 placeholder:text-gray-300 focus:outline-none focus:border-green-500 transition-colors";

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">帳號管理</h1>
          <p className="text-gray-500 text-sm mt-1">管理 Upload-Post 發布帳號與社群平台綁定</p>
        </div>
        <button onClick={load}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs text-gray-400 border border-gray-200 hover:border-gray-300 hover:text-gray-700 transition-colors cursor-pointer">
          <RefreshCw size={13} /> 重新整理
        </button>
      </div>

      {/* API Status Banner */}
      <div className={`glass rounded-2xl px-5 py-4 flex items-center justify-between
        ${apiStatus?.ok ? "border-emerald-500/15" : "border-red-500/15"}`}>
        <div className="flex items-center gap-3">
          {apiStatus?.ok
            ? <div className="relative"><span className="absolute inline-flex h-2.5 w-2.5 animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" /></div>
            : <WifiOff size={14} className="text-red-500" />}
          <div>
            <p className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              Upload-Post API
              {apiStatus?.ok && <Wifi size={12} className="text-emerald-500" />}
            </p>
            {apiStatus?.ok
              ? <p className="text-xs text-gray-400 mt-0.5">{apiStatus.email} · {apiStatus.plan} plan</p>
              : <p className="text-xs text-red-500/80 mt-0.5">未連線 — 請聯絡管理員設定 API Key</p>}
          </div>
        </div>
      </div>

      {/* Account List */}
      <div className="glass rounded-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest">
            發布帳號 <span className="ml-1 text-gray-300">({accounts.length})</span>
          </h2>
          <button onClick={() => setShowCreate(true)} disabled={!apiStatus?.ok}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed glow-sm">
            <Plus size={13} /> 新增帳號
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 gap-3 text-gray-300 text-sm">
            <span className="w-5 h-5 border-2 border-gray-200 border-t-transparent rounded-full animate-spin" />
            載入中...
          </div>
        ) : error ? (
          <div className="px-6 py-10 text-center space-y-2">
            <AlertCircle size={24} className="text-red-400/50 mx-auto" />
            <p className="text-red-400 text-sm">{error}</p>
            <button onClick={load} className="text-xs text-gray-400 hover:text-gray-600 cursor-pointer transition-colors">重試</button>
          </div>
        ) : accounts.length === 0 ? (
          <div className="px-6 py-16 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-gray-50 border border-gray-200 flex items-center justify-center mx-auto">
              <Plus size={20} className="text-gray-300" />
            </div>
            <p className="text-gray-300 text-sm">尚無帳號</p>
            <p className="text-gray-200 text-xs">點上方「新增帳號」建立第一個</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {accounts.map(acc => (
              <AccountCard
                key={acc.username}
                acc={acc}
                isAdmin={acc.username === adminProfile}
                onLink={() => handleLink(acc)}
                onDelete={() => handleDelete(acc.username)}
                linkLoading={linkLoading === acc.username}
                deleting={deleting === acc.username}
              />
            ))}
          </div>
        )}
      </div>

      {/* Upload Status Checker */}
      <div className="glass rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-widest">查詢上傳狀態</h2>
          <p className="text-xs text-gray-300 mt-1">輸入 request_id 查詢各平台發布進度</p>
        </div>
        <div className="flex gap-2">
          <input value={statusId} onChange={e => setStatusId(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleCheckStatus()}
            placeholder="request_id..."
            className="flex-1 bg-white border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm font-mono text-gray-600 placeholder:text-gray-300 focus:outline-none focus:border-green-500 transition-colors" />
          <button onClick={handleCheckStatus} disabled={checkingStatus || !statusId.trim()}
            className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-green-600 hover:bg-green-700 text-white transition-colors cursor-pointer disabled:opacity-40">
            {checkingStatus ? "查詢中..." : "查詢"}
          </button>
        </div>

        {statusResult && (
          <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                statusResult.status === "completed" ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" :
                statusResult.status === "failed"    ? "bg-red-500/10 text-red-600 border-red-500/20" :
                "bg-amber-500/10 text-amber-600 border-amber-500/20"}`}>
                {statusResult.status as string}
              </span>
              <span className="text-xs text-gray-400 font-mono">{statusResult.request_id as string}</span>
            </div>
            {Boolean(statusResult.platforms) && (
              <div className="space-y-2">
                {Object.entries(statusResult.platforms as Record<string, { status: string; url?: string } | unknown>).map(([p, rawInfo]) => { const info = rawInfo as { status: string; url?: string }; return (
                  <div key={p} className="flex items-center justify-between">
                    <span className="text-xs text-gray-500 capitalize font-medium">{p}</span>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs ${info.status === "completed" ? "text-emerald-600" : info.status === "failed" ? "text-red-600" : "text-amber-600"}`}>
                        {info.status}
                      </span>
                      {info.url && (
                        <a href={info.url} target="_blank" rel="noreferrer"
                          className="flex items-center gap-1 text-xs text-green-600 hover:text-green-700 transition-colors cursor-pointer">
                          查看貼文 <ExternalLink size={10} />
                        </a>
                      )}
                    </div>
                  </div>
                ); })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Create Modal ── */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          onClick={e => { if (e.target === e.currentTarget) { setShowCreate(false); setCreateError(""); } }}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md space-y-5 shadow-2xl border border-gray-200">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-gray-900">新增發布帳號</h3>
                <p className="text-xs text-gray-400 mt-1">建立後可產生連結，讓用戶綁定自己的社群帳號</p>
              </div>
              <button onClick={() => { setShowCreate(false); setCreateError(""); }}
                className="w-8 h-8 rounded-lg bg-gray-50 hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-700 cursor-pointer transition-colors">
                <X size={14} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs text-gray-500 font-medium mb-1.5">
                  帳號名稱 <span className="text-red-500">*</span>
                </label>
                <input value={newName} onChange={e => setNewName(e.target.value)}
                  placeholder="例如：client_a、brand_tw"
                  className={inputCls} />
              </div>
              <div>
                <label className="block text-xs text-gray-500 font-medium mb-1.5">Email（選填）</label>
                <input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)}
                  placeholder="client@example.com"
                  className={inputCls} />
              </div>
            </div>
            {createError && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-500/[0.08] border border-red-500/20 text-red-600 text-xs">
                <AlertCircle size={13} /> {createError}
              </div>
            )}
            <div className="flex gap-2 pt-1">
              <button onClick={() => { setShowCreate(false); setCreateError(""); }}
                className="flex-1 py-2.5 rounded-xl text-sm border border-gray-200 text-gray-400 hover:border-gray-300 hover:text-gray-700 cursor-pointer transition-colors">
                取消
              </button>
              <button onClick={handleCreate} disabled={creating}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-green-600 hover:bg-green-700 text-white cursor-pointer transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                {creating
                  ? <><span className="w-4 h-4 border-2 border-white/30 border-t-transparent rounded-full animate-spin" /> 建立中...</>
                  : "建立帳號"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Link Modal ── */}
      {linkInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={e => { if (e.target === e.currentTarget) { setLinkInfo(null); load(); } }}>
          <div className="bg-white rounded-2xl w-full max-w-md space-y-5 p-6 shadow-2xl border border-gray-200">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-gray-900">社群帳號綁定</h3>
                <p className="text-xs text-gray-400 mt-0.5">帳號：<span className="text-gray-600 font-mono">{linkInfo.name}</span></p>
              </div>
              <button onClick={() => { setLinkInfo(null); load(); }}
                className="w-8 h-8 rounded-lg bg-gray-50 hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-700 cursor-pointer transition-colors">
                <X size={14} />
              </button>
            </div>

            {/* Primary CTA */}
            <button
              onClick={() => window.open(linkInfo.url, "_blank", "width=520,height=700,scrollbars=yes")}
              className="w-full py-4 rounded-2xl bg-green-600 hover:bg-green-700 text-white font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2.5">
              <ExternalLink size={16} />
              開啟社群帳號綁定頁面
            </button>

            {/* Divider */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-gray-100" />
              <span className="text-xs text-gray-300">或複製連結傳給用戶</span>
              <div className="flex-1 h-px bg-gray-100" />
            </div>

            {/* Copy link */}
            <div className="flex gap-2">
              <div className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-[11px] font-mono text-gray-400 truncate">
                {linkInfo.url}
              </div>
              <button
                onClick={() => handleCopy(linkInfo.url)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-medium transition-all cursor-pointer
                  ${copied
                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600"
                    : "bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100 hover:text-gray-800"}`}>
                {copied ? <><CheckCircle2 size={12} /><span>已複製</span></> : <><Copy size={12} /><span>複製</span></>}
              </button>
            </div>
            {linkInfo.expires_at && (
              <p className="text-[11px] text-gray-300 text-center">有效期：{linkInfo.expires_at}</p>
            )}

            <p className="text-[11px] text-gray-300 text-center">綁定完成後點下方「完成」刷新帳號狀態</p>

            <button onClick={() => { setLinkInfo(null); load(); }}
              className="w-full py-3 rounded-2xl border border-gray-200 text-sm text-gray-400 hover:border-gray-300 hover:text-gray-700 transition-colors cursor-pointer">
              完成，刷新帳號狀態
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
