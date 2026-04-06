import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

const UP_BASE = 'https://api.upload-post.com/api'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ requestId: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { requestId } = await params
  const { data: s } = await supabase
    .from('user_settings').select('upload_post_key').eq('user_id', user.id).single()
  const upKey = s?.upload_post_key || process.env.UPLOAD_POST_KEY
  if (!upKey) return NextResponse.json({ error: 'API Key 未設定' }, { status: 400 })

  const res = await fetch(`${UP_BASE}/uploadposts/request/${requestId}`, {
    headers: { 'Authorization': `Apikey ${upKey}` },
  })
  return NextResponse.json(await res.json())
}
