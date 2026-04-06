import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: s } = await supabase
    .from('user_settings').select('upload_post_key').eq('user_id', user.id).single()
  const upKey = s?.upload_post_key || process.env.UPLOAD_POST_KEY

  if (!upKey) return NextResponse.json({ valid: false, error: 'API Key 未設定' })

  try {
    const res = await fetch('https://api.upload-post.com/api/uploadposts/me', {
      headers: { 'Authorization': `Apikey ${upKey}` },
      signal:  AbortSignal.timeout(8000),
    })
    if (!res.ok) return NextResponse.json({ valid: false, status: res.status })
    const data = await res.json()
    return NextResponse.json({ valid: true, ...data })
  } catch (e) {
    return NextResponse.json({ valid: false, error: String(e) })
  }
}
