import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

const UP_BASE = 'https://api.upload-post.com/api'

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  const [{ data: job }, { data: settings }] = await Promise.all([
    supabase.from('jobs').select('*').eq('id', id).eq('user_id', user.id).single(),
    supabase.from('user_settings').select('*').eq('user_id', user.id).single(),
  ])

  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 })
  if (!job.output_url) return NextResponse.json({ error: '影片尚未生成' }, { status: 400 })

  const upKey     = settings?.upload_post_key     || process.env.UPLOAD_POST_KEY
  const upProfile = settings?.upload_post_profile || process.env.UPLOAD_POST_PROFILE || 'default'

  if (!upKey) return NextResponse.json({ error: 'Upload-Post API Key 未設定' }, { status: 400 })

  // Check dry_run / skip_upload
  const skipUpload = settings?.skip_upload || process.env.SKIP_UPLOAD === 'true'
  if (skipUpload) {
    await supabase.from('jobs').update({ step_upload: 'done', status: 'done' }).eq('id', id)
    return NextResponse.json({ ok: true, dry_run: true })
  }

  const platforms = (job.platforms || 'youtube,instagram').split(',').filter(Boolean)
  const newsItems: Array<{ hook?: string; title?: string; summary?: string }> = job.news_items ?? []

  const titles  = newsItems.map(it => it.title).filter(Boolean)
  const title   = titles.join(' | ') || '今日 AI 快訊'
  const desc    = newsItems.map(it => `【${it.hook ?? ''}】\n${it.summary ?? ''}`).join('\n\n')
    + '\n\n#AI快訊 #人工智慧 #科技新聞'

  await supabase.from('jobs').update({ step_upload: 'running' }).eq('id', id)

  try {
    const body: Record<string, unknown> = {
      url:          job.output_url,
      title,
      description:  desc,
      platforms,
      user:         upProfile,
      async_upload: true,
    }

    if (platforms.includes('youtube'))   { body.privacyStatus = 'public'; body.containsSyntheticMedia = true }
    if (platforms.includes('instagram')) { body.media_type = 'REELS'; body.share_to_feed = true }
    if (platforms.includes('tiktok'))    { body.privacy_level = 'PUBLIC_TO_EVERYONE' }

    const res = await fetch(`${UP_BASE}/uploadposts/request`, {
      method:  'POST',
      headers: { 'Authorization': `Apikey ${upKey}`, 'Content-Type': 'application/json' },
      body:    JSON.stringify(body),
    })

    if (!res.ok) {
      const err = await res.text()
      throw new Error(`Upload-Post 上傳失敗 (${res.status}): ${err}`)
    }

    const data = await res.json()

    await supabase.from('jobs').update({
      step_upload: 'done',
      status:      'done',
      finished_at: new Date().toISOString(),
    }).eq('id', id)

    return NextResponse.json({ ok: true, request_id: data.request_id })
  } catch (e) {
    await supabase.from('jobs').update({ step_upload: 'failed', error: String(e) }).eq('id', id)
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}
