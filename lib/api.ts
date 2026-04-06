// All routes are internal Next.js API routes — no external backend needed.
const API = '/api'

export interface NewsItem {
  hook: string; title: string; summary: string; script: string;
  source_url: string; source_name: string; og_image?: string;
}

export interface RawNewsItem {
  cache_id: number;
  title: string; summary: string; url: string; source: string;
  source_type?: string;
  screenshot_blocked: boolean;
}

export interface NewsSource {
  id: string; label: string; icon: string; default: boolean;
}

export interface Job {
  id: number; date: string; triggered_by: string; topic?: string;
  lang?: string; platforms: string; status: string;
  step_news: string; step_screenshot: string; step_audio: string;
  step_video: string; step_upload: string;
  output_url?: string; error?: string; tokens_used?: number;
  news_items?: NewsItem[];
  audio_data?: Array<{ url: string; duration: number }>;
  started_at?: string; finished_at?: string; created_at: string;
}

export interface Stats {
  total: number; done: number; failed: number; running: number;
  success_rate: number; last_run_date?: string;
}

export interface ShotInfo {
  index: number; filename: string; url: string | null; exists: boolean;
}

export const apiClient = {
  async getStats(): Promise<Stats> {
    const r = await fetch(`${API}/stats`); return r.json();
  },
  async listJobs(limit = 30): Promise<Job[]> {
    const r = await fetch(`${API}/jobs?limit=${limit}`); return r.json();
  },
  async getJob(id: number): Promise<Job> {
    const r = await fetch(`${API}/jobs/${id}`); return r.json();
  },
  async getNewsSources(): Promise<{ sources: NewsSource[]; defaults: string[] }> {
    const r = await fetch(`${API}/news/sources`); return r.json();
  },
  async fetchNews(topic?: string, lang = 'zh-TW', sources?: string[]): Promise<{
    keyword: string; lang: string; from_cache: boolean; items: RawNewsItem[];
  }> {
    const params = new URLSearchParams({ lang });
    if (topic) params.set('topic', topic);
    if (sources?.length) params.set('sources', sources.join(','));
    const r = await fetch(`${API}/news/fetch?${params}`);
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async getCandidates(jobId: number): Promise<{ items: RawNewsItem[] }> {
    const r = await fetch(`${API}/news/candidates?job_id=${jobId}`);
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async blockCacheItem(cacheId: number) {
    await fetch(`${API}/news/cache/${cacheId}/block`, { method: 'POST' });
  },
  async getJobNews(id: number): Promise<{ items: NewsItem[] }> {
    const r = await fetch(`${API}/jobs/${id}/news`); return r.json();
  },
  async confirmScript(id: number, items: NewsItem[]) {
    const r = await fetch(`${API}/jobs/${id}/confirm_script`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async triggerJob(opts: {
    topic?: string; lang?: string; platforms?: string[];
    selected_news?: RawNewsItem[];
  }): Promise<{
    job_id: number; date: string; status: string;
    step_news: string; step_screenshot: string;
    news_items: NewsItem[];
  }> {
    const r = await fetch(`${API}/jobs/trigger`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(opts),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },

  // ── Pipeline steps (client-driven) ──────────────────────────────────────
  async runTTS(id: number): Promise<{ ok: boolean; audio_data: Array<{ url: string; duration: number }> }> {
    const r = await fetch(`${API}/jobs/${id}/run-tts`, { method: 'POST' });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async runCompose(id: number): Promise<{
    ok?: boolean; status: string; output_url?: string; ffmpeg_job_id?: string
  }> {
    const r = await fetch(`${API}/jobs/${id}/run-compose`, { method: 'POST' });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async getComposeStatus(id: number, ffmpegJobId: string): Promise<{
    status: string; output_url?: string; error?: string
  }> {
    const r = await fetch(`${API}/jobs/${id}/compose-status?ffmpeg_job_id=${ffmpegJobId}`);
    return r.json();
  },
  async runUpload(id: number): Promise<{ ok: boolean }> {
    const r = await fetch(`${API}/jobs/${id}/run-upload`, { method: 'POST' });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  // ─────────────────────────────────────────────────────────────────────────

  async getSettings() { const r = await fetch(`${API}/settings`); return r.json(); },
  async updateSettings(data: Record<string, string>) {
    const r = await fetch(`${API}/settings`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return r.json();
  },
  async verifyUploadPostKey() { const r = await fetch(`${API}/accounts/me`); return r.json(); },
  async listAccounts() { const r = await fetch(`${API}/accounts`); return r.json(); },
  async createAccount(email: string, name: string) {
    const r = await fetch(`${API}/accounts`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, name }),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async deleteAccount(userId: string) {
    const r = await fetch(`${API}/accounts/${userId}`, { method: 'DELETE' });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async generateAccountLink(userId: string) {
    const r = await fetch(`${API}/accounts/${userId}/link`, { method: 'POST' });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async getUploadStatus(requestId: string) {
    const r = await fetch(`${API}/accounts/upload-status/${requestId}`);
    return r.json();
  },
  async cancelJob(id: number) {
    const r = await fetch(`${API}/jobs/${id}/cancel`, { method: 'POST' });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
  async getJobScreenshots(id: number): Promise<ShotInfo[]> {
    const r = await fetch(`${API}/jobs/${id}/screenshots`); return r.json();
  },
  async continueJob(id: number) {
    const r = await fetch(`${API}/jobs/${id}/continue`, { method: 'POST' });
    return r.json();
  },
  // Stubs kept for history page compatibility
  async retakeScreenshot(jobId: number, _n: number, _url?: string): Promise<{ ok: boolean; url: string }> {
    void jobId; return { ok: false, url: '' };
  },
  async uploadJob(id: number) {
    const r = await fetch(`${API}/jobs/${id}/run-upload`, { method: 'POST' });
    return r.json();
  },
  videoUrl(jobId: number): string {
    // In the new system, use job.output_url directly.
    // This method is kept for backward compat but returns empty for unknown jobs.
    void jobId; return '';
  },
  async replaceItem(_jobId: number, _n: number, _cacheId: number): Promise<{
    ok: boolean; item: NewsItem; url: string | null; screenshot_ok: boolean
  }> {
    throw new Error('replaceItem not supported in serverless mode');
  },
  async getLLMModels(_url?: string): Promise<{ provider: string; models: string[]; error?: string }> {
    return { provider: 'groq', models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'] };
  },
  async regenerateJob(id: number) {
    const r = await fetch(`${API}/jobs/trigger`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ selected_news: [] }),
    });
    void id; return r.json();
  },
};
