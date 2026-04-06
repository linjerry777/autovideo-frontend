import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

// Returns og:image URLs stored in news_items as "screenshots"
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

  const items: Array<{ og_image?: string }> = job?.news_items ?? []
  const shots = items.map((item, i) => ({
    index:    i + 1,
    filename: `news_${String(i + 1).padStart(2, '0')}.png`,
    url:      item.og_image ?? null,
    exists:   !!item.og_image,
  }))

  return NextResponse.json(shots)
}
