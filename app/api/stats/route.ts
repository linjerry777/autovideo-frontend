import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: jobs } = await supabase
    .from('jobs')
    .select('status, created_at')
    .eq('user_id', user.id)

  if (!jobs) return NextResponse.json({ total: 0, done: 0, failed: 0, running: 0, success_rate: 0 })

  const total   = jobs.length
  const done    = jobs.filter(j => j.status === 'done').length
  const failed  = jobs.filter(j => j.status === 'failed').length
  const running = jobs.filter(j => j.status === 'running').length

  return NextResponse.json({
    total,
    done,
    failed,
    running,
    success_rate: total ? Math.round((done / total) * 1000) / 10 : 0,
    last_run_date: jobs[0]?.created_at?.split('T')[0] ?? null,
  })
}
