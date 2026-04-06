import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const today = new Date().toISOString().split('T')[0]
  const { data: items } = await supabase
    .from('news_cache')
    .select('*')
    .eq('user_id', user.id)
    .eq('fetch_date', today)
    .order('blocked', { ascending: true })
    .order('id', { ascending: true })

  return NextResponse.json({
    items: (items ?? []).map(r => ({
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
