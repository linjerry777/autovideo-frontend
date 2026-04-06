import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

const UP_BASE = 'https://api.upload-post.com/api'

async function getUpKey(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const { data: s } = await supabase
    .from('user_settings').select('upload_post_key').eq('user_id', userId).single()
  return s?.upload_post_key || process.env.UPLOAD_POST_KEY || ''
}

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const upKey = await getUpKey(supabase, user.id)
  if (!upKey) return NextResponse.json({ users: [] })

  try {
    const res  = await fetch(`${UP_BASE}/uploadposts/users`, {
      headers: { 'Authorization': `Apikey ${upKey}` },
    })
    const raw  = await res.json()
    const users = Array.isArray(raw) ? raw
      : (raw.users ?? raw.profiles ?? raw.data ?? raw.items ?? [])
    return NextResponse.json({ users })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const upKey = await getUpKey(supabase, user.id)
  if (!upKey) return NextResponse.json({ error: 'API Key 未設定' }, { status: 400 })

  const { email, name } = await request.json()
  const res = await fetch(`${UP_BASE}/uploadposts/users`, {
    method:  'POST',
    headers: { 'Authorization': `Apikey ${upKey}`, 'Content-Type': 'application/json' },
    body:    JSON.stringify({ email, name }),
  })
  if (!res.ok) return NextResponse.json({ error: await res.text() }, { status: res.status })
  return NextResponse.json(await res.json())
}
