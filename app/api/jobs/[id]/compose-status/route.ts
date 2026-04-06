import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

const UP_BASE = 'https://api.upload-post.com/api'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id }       = await params
  const ffmpegJobId  = request.nextUrl.searchParams.get('ffmpeg_job_id')
  if (!ffmpegJobId)  return NextResponse.json({ error: 'Missing ffmpeg_job_id' }, { status: 400 })

  const { data: settings } = await supabase
    .from('user_settings').select('upload_post_key').eq('user_id', user.id).single()
  const upKey = settings?.upload_post_key || process.env.UPLOAD_POST_KEY
  if (!upKey) return NextResponse.json({ error: 'Upload-Post API Key 未設定' }, { status: 400 })

  const pollRes  = await fetch(`${UP_BASE}/uploadposts/ffmpeg/jobs/${ffmpegJobId}`, {
    headers: { 'Authorization': `Apikey ${upKey}` },
  })
  const pollData = await pollRes.json()

  if (pollData.status === 'FINISHED') {
    // Download and save to Supabase Storage
    const dlRes = await fetch(`${UP_BASE}/uploadposts/ffmpeg/jobs/${ffmpegJobId}/download`, {
      headers: { 'Authorization': `Apikey ${upKey}` },
    })
    const videoBuffer = Buffer.from(await dlRes.arrayBuffer())

    const storagePath = `${user.id}/jobs/${id}/output.mp4`
    await supabase.storage.from('autovideo').upload(storagePath, videoBuffer, {
      contentType: 'video/mp4', upsert: true,
    })

    const { data: { publicUrl } } = supabase.storage.from('autovideo').getPublicUrl(storagePath)
    await supabase.from('jobs').update({
      step_video:  'done',
      output_url:  publicUrl,
      finished_at: new Date().toISOString(),
    }).eq('id', id)

    return NextResponse.json({ status: 'done', output_url: publicUrl })
  }

  if (pollData.status === 'ERROR') {
    const errMsg = `FFmpeg 錯誤: ${pollData.error ?? 'unknown'}`
    await supabase.from('jobs').update({ step_video: 'failed', status: 'failed', error: errMsg }).eq('id', id)
    return NextResponse.json({ status: 'error', error: errMsg })
  }

  return NextResponse.json({ status: 'processing' })
}
