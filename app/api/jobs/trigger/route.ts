import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import Groq from 'groq-sdk'

interface RawNewsItem {
  cache_id: number
  title: string
  summary: string
  url: string
  source: string
}

async function extractOgImage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AutoVideo/1.0)' },
      signal: AbortSignal.timeout(8000),
    })
    const html = await res.text()
    const match =
      html.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i) ??
      html.match(/content=["']([^"']+)["'][^>]*property=["']og:image["']/i) ??
      html.match(/name=["']twitter:image["'][^>]*content=["']([^"']+)["']/i)
    return match?.[1] ?? null
  } catch {
    return null
  }
}

async function processNewsWithGroq(
  items: RawNewsItem[],
  topic: string | null,
  groqKey: string
): Promise<Array<{
  hook: string; title: string; summary: string; script: string
  source_url: string; source_name: string; og_image?: string
}>> {
  const groq = new Groq({ apiKey: groqKey })
  const keyword = topic || 'AI 科技'

  const headlines = items.map((item, i) =>
    `${i + 1}. [${item.source}] ${item.title}\n   URL: ${item.url}\n   ${item.summary.slice(0, 120)}`
  ).join('\n\n')

  const topicLine = topic ? `主題：${topic}（只選跟這個主題直接相關的新聞）\n\n` : ''

  const prompt = `以下是搜尋「${keyword}」得到的 ${items.length} 則新聞。請為每一則生成適合短影音（Shorts/Reels/TikTok）的腳本。

${topicLine}每則新聞請用以下 JSON 格式：
{
  "hook": "開場鉤子（5-8字，製造懸念或衝擊）",
  "title": "標題（15字以內，中文）",
  "summary": "摘要（40字以內，中文，口語化）",
  "script": "旁白腳本（60字以內，像在跟朋友說話的語氣）",
  "source_url": "完整的新聞原始 URL",
  "source_name": "媒體名稱"
}

新聞列表：
${headlines}

請直接回傳 ${items.length} 則的 JSON 陣列，不要加任何其他文字或 markdown。`

  const resp = await groq.chat.completions.create({
    model:      process.env.GROQ_MODEL ?? 'llama-3.3-70b-versatile',
    messages:   [{ role: 'user', content: prompt }],
    temperature: 0.7,
    max_tokens:  2048,
  })

  let raw = resp.choices[0].message.content?.trim() ?? '[]'
  raw = raw.replace(/^```[a-z]*\n?/i, '').replace(/\n?```$/i, '')
  return JSON.parse(raw)
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const {
    topic,
    lang = 'zh-TW',
    platforms = ['youtube', 'instagram'],
    selected_news = [],
  }: {
    topic?: string
    lang?: string
    platforms?: string[]
    selected_news?: RawNewsItem[]
  } = body

  // ── Stripe plan gate (plug-in point) ─────────────────────────────────────
  // const { data: profile } = await supabase.from('profiles').select('plan,videos_this_month,videos_limit').eq('id', user.id).single()
  // if (profile && profile.plan === 'free' && profile.videos_this_month >= profile.videos_limit) {
  //   return NextResponse.json({ error: 'PLAN_LIMIT', upgrade_url: '/pricing' }, { status: 403 })
  // }
  // ─────────────────────────────────────────────────────────────────────────

  // Get user settings for API keys
  const { data: settings } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', user.id)
    .single()

  const groqKey = settings?.groq_api_key || process.env.GROQ_API_KEY
  if (!groqKey) return NextResponse.json({ error: 'Groq API key 未設定' }, { status: 400 })

  // Run Groq to format news items into scripts
  let newsItems: Array<{
    hook: string; title: string; summary: string; script: string
    source_url: string; source_name: string; og_image?: string
  }>

  try {
    newsItems = await processNewsWithGroq(selected_news, topic ?? null, groqKey)
  } catch (e) {
    return NextResponse.json({ error: `Groq 處理失敗: ${e}` }, { status: 502 })
  }

  // Fetch og:images in parallel
  const ogImages = await Promise.all(
    newsItems.map(item => extractOgImage(item.source_url))
  )
  newsItems = newsItems.map((item, i) => ({ ...item, og_image: ogImages[i] ?? undefined }))

  // Create job in Supabase
  const today = new Date().toISOString().split('T')[0]
  const { data: job, error } = await supabase
    .from('jobs')
    .insert({
      user_id:        user.id,
      date:           today,
      triggered_by:   'manual',
      topic:          topic ?? null,
      lang,
      platforms:      platforms.join(','),
      status:         'running',
      step_news:      'done',
      step_screenshot:'script_review',
      news_items:     newsItems,
      started_at:     new Date().toISOString(),
    })
    .select()
    .single()

  if (error || !job) return NextResponse.json({ error: error?.message ?? 'DB error' }, { status: 500 })

  return NextResponse.json({
    job_id:     job.id,
    date:       job.date,
    status:     job.status,
    step_news:       job.step_news,
    step_screenshot: job.step_screenshot,
    news_items: newsItems,
  })
}
