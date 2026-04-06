import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

const DEFAULT_KEYWORD = 'AI artificial intelligence technology'

function googleNewsUrl(keyword: string, days = 3) {
  const q = encodeURIComponent(`${keyword} when:${days}d`)
  return `https://news.google.com/rss/search?q=${q}&hl=en-US&gl=US&ceid=US:en`
}

async function fetchRSS(keyword: string): Promise<Array<{
  title: string; summary: string; url: string; source: string
}>> {
  for (const days of [3, 7, 30]) {
    try {
      const res = await fetch(googleNewsUrl(keyword, days), {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        next: { revalidate: 0 },
      })
      const xml = await res.text()

      const items: Array<{ title: string; summary: string; url: string; source: string }> = []
      const itemMatches = xml.matchAll(/<item>([\s\S]*?)<\/item>/g)

      for (const match of itemMatches) {
        const block = match[1]
        const title   = (block.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/) ?? block.match(/<title>(.*?)<\/title>/))?.[1] ?? ''
        const link    = (block.match(/<link>(.*?)<\/link>/))?.[1] ?? ''
        const desc    = (block.match(/<description><!\[CDATA\[(.*?)\]\]><\/description>/) ?? block.match(/<description>(.*?)<\/description>/))?.[1] ?? ''
        const source  = (block.match(/<source[^>]*>(.*?)<\/source>/))?.[1] ?? 'Google News'

        if (title && link) {
          items.push({
            title:   title.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'),
            summary: desc.replace(/<[^>]+>/g, '').slice(0, 300),
            url:     link,
            source,
          })
        }
        if (items.length >= 30) break
      }

      if (items.length > 0) return items
    } catch { /* try wider range */ }
  }
  return []
}

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = request.nextUrl
  const topic = searchParams.get('topic') ?? ''
  const lang  = searchParams.get('lang') ?? 'zh-TW'
  const today = new Date().toISOString().split('T')[0]

  // Check today's cache
  const { data: cached } = await supabase
    .from('news_cache')
    .select('*')
    .eq('user_id', user.id)
    .eq('topic', topic)
    .eq('lang', lang)
    .eq('fetch_date', today)
    .order('blocked', { ascending: true })
    .order('id', { ascending: true })

  if (cached && cached.length > 0) {
    return NextResponse.json({
      keyword:    topic || DEFAULT_KEYWORD,
      lang,
      from_cache: true,
      items: cached.map(r => ({
        cache_id:          r.id,
        title:             r.title,
        summary:           r.summary,
        url:               r.url,
        source:            r.source,
        source_type:       'google',
        screenshot_blocked: r.blocked,
      })),
    })
  }

  // Fetch fresh
  const keyword  = topic || DEFAULT_KEYWORD
  const rawItems = await fetchRSS(keyword)

  if (rawItems.length === 0) {
    return NextResponse.json({ error: '無法取得新聞，請稍後再試' }, { status: 502 })
  }

  // Save to cache
  const rows = rawItems.map(item => ({
    user_id:    user.id,
    topic,
    lang,
    fetch_date: today,
    title:      item.title,
    summary:    item.summary,
    url:        item.url,
    source:     item.source,
  }))

  const { data: inserted } = await supabase
    .from('news_cache')
    .insert(rows)
    .select('id')

  const ids = inserted?.map(r => r.id) ?? []

  return NextResponse.json({
    keyword,
    lang,
    from_cache: false,
    items: rawItems.map((item, i) => ({
      cache_id:          ids[i] ?? i,
      title:             item.title,
      summary:           item.summary,
      url:               item.url,
      source:            item.source,
      source_type:       'google',
      screenshot_blocked: false,
    })),
  })
}
