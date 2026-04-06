import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const { data: job } = await supabase
    .from('jobs')
    .select('news_items')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  return NextResponse.json({ items: job?.news_items ?? [] })
}
