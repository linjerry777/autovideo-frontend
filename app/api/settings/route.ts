import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: s } = await supabase
    .from('user_settings').select('*').eq('user_id', user.id).single()

  return NextResponse.json({
    fish_audio_key:      s?.fish_audio_key      ?? '',
    fish_audio_voice:    s?.fish_audio_voice     ?? '',
    upload_post_key:     s?.upload_post_key      ?? '',
    upload_post_profile: s?.upload_post_profile  ?? 'default',
    platforms:           s?.platforms            ?? 'youtube,instagram',
    skip_upload:         String(s?.skip_upload   ?? false),
    dry_run:             String(s?.dry_run        ?? false),
  })
}

export async function PUT(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await request.json()
  const update: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  }

  if ('fish_audio_key'      in body) update.fish_audio_key      = body.fish_audio_key
  if ('fish_audio_voice'    in body) update.fish_audio_voice     = body.fish_audio_voice
  if ('upload_post_key'     in body) update.upload_post_key      = body.upload_post_key
  if ('upload_post_profile' in body) update.upload_post_profile  = body.upload_post_profile
  if ('platforms'           in body) update.platforms            = body.platforms
  if ('skip_upload'         in body) update.skip_upload          = body.skip_upload === 'true' || body.skip_upload === true
  if ('dry_run'             in body) update.dry_run              = body.dry_run === 'true' || body.dry_run === true

  const { error } = await supabase
    .from('user_settings')
    .upsert({ user_id: user.id, ...update })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
