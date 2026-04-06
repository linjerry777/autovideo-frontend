import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

const UP_BASE = 'https://api.upload-post.com/api'

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { userId } = await params
  const { data: s } = await supabase
    .from('user_settings').select('upload_post_key').eq('user_id', user.id).single()
  const upKey = s?.upload_post_key || process.env.UPLOAD_POST_KEY
  if (!upKey) return NextResponse.json({ error: 'API Key 未設定' }, { status: 400 })

  const res = await fetch(`${UP_BASE}/uploadposts/users/${userId}`, {
    method:  'DELETE',
    headers: { 'Authorization': `Apikey ${upKey}` },
  })
  if (!res.ok) return NextResponse.json({ error: await res.text() }, { status: res.status })
  return NextResponse.json({ ok: true })
}
