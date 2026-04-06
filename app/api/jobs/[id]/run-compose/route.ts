import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

const UP_BASE   = 'https://api.upload-post.com/api'
const UP_FFMPEG = `${UP_BASE}/uploadposts/ffmpeg/jobs/upload`

function buildFfmpegCommand(
  items: Array<{ og_image?: string }>,
  audioData: Array<{ url: string; duration: number }>
): { command: string; files: string[] } {
  const n = items.length
  const files: string[] = []

  // images first, then audios
  for (let i = 0; i < n; i++) files.push(items[i].og_image ?? '')
  for (let i = 0; i < n; i++) files.push(audioData[i]?.url ?? '')

  // Build filter_complex: scale each image to 1080x1920, then concat with audio
  const scaleFilters = Array.from({ length: n }, (_, i) =>
    `[${i}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1[v${i}]`
  ).join(';')

  const concatInputs = Array.from({ length: n }, (_, i) =>
    `[v${i}][${n + i}:a]`
  ).join('')

  const filterComplex = `${scaleFilters};${concatInputs}concat=n=${n}:v=1:a=1[v][a]`

  // Input flags: -loop 1 -t {dur} per image, -t {dur} per audio
  const imgInputs = Array.from({ length: n }, (_, i) =>
    `-loop 1 -t ${audioData[i]?.duration ?? 15} -i {input${i}}`
  ).join(' ')

  const audInputs = Array.from({ length: n }, (_, i) =>
    `-t ${audioData[i]?.duration ?? 15} -i {input${n + i}}`
  ).join(' ')

  const command = [
    'ffmpeg',
    imgInputs,
    audInputs,
    `-filter_complex "${filterComplex}"`,
    '-map "[v]" -map "[a]"',
    '-c:v libx264 -preset fast -crf 23',
    '-c:a aac -b:a 128k',
    '-pix_fmt yuv420p',
    '{output}',
  ].join(' ')

  return { command, files }
}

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
    supabase.from('user_settings').select('upload_post_key').eq('user_id', user.id).single(),
  ])

  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 })

  const upKey = settings?.upload_post_key || process.env.UPLOAD_POST_KEY
  if (!upKey) return NextResponse.json({ error: 'Upload-Post API Key 未設定' }, { status: 400 })

  const newsItems: Array<{ og_image?: string }> = job.news_items ?? []
  const audioData: Array<{ url: string; duration: number }> = job.audio_data ?? []

  if (audioData.length === 0) {
    return NextResponse.json({ error: '尚未生成語音，請先執行 TTS' }, { status: 400 })
  }

  await supabase.from('jobs').update({ step_video: 'running' }).eq('id', id)

  const { command, files } = buildFfmpegCommand(newsItems, audioData)

  // Submit to Upload-Post FFmpeg
  let ffmpegJobId: string
  try {
    const res = await fetch(UP_FFMPEG, {
      method:  'POST',
      headers: {
        'Authorization': `Apikey ${upKey}`,
        'Content-Type':  'application/json',
      },
      body: JSON.stringify({
        files,
        full_command:     command,
        output_extension: 'mp4',
      }),
    })

    if (!res.ok) {
      const err = await res.text()
      throw new Error(`Upload-Post FFmpeg 提交失敗 (${res.status}): ${err}`)
    }

    const data = await res.json()
    ffmpegJobId = data.job_id ?? data.id
    if (!ffmpegJobId) throw new Error('Upload-Post 未回傳 job_id')
  } catch (e) {
    await supabase.from('jobs').update({ step_video: 'failed', status: 'failed', error: String(e) }).eq('id', id)
    return NextResponse.json({ error: String(e) }, { status: 502 })
  }

  // Poll up to 55 seconds (Vercel Pro limit = 60s)
  const deadline = Date.now() + 55_000
  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, 4000))

    const pollRes  = await fetch(`${UP_BASE}/uploadposts/ffmpeg/jobs/${ffmpegJobId}`, {
      headers: { 'Authorization': `Apikey ${upKey}` },
    })
    const pollData = await pollRes.json()

    if (pollData.status === 'FINISHED') {
      // Download and upload to Supabase Storage
      const dlRes = await fetch(`${UP_BASE}/uploadposts/ffmpeg/jobs/${ffmpegJobId}/download`, {
        headers: { 'Authorization': `Apikey ${upKey}` },
      })
      const videoBuffer = Buffer.from(await dlRes.arrayBuffer())

      const storagePath = `${user.id}/jobs/${id}/output.mp4`
      await supabase.storage.from('autovideo').upload(storagePath, videoBuffer, {
        contentType: 'video/mp4',
        upsert:      true,
      })

      const { data: { publicUrl } } = supabase.storage.from('autovideo').getPublicUrl(storagePath)

      await supabase.from('jobs').update({
        step_video:  'done',
        output_url:  publicUrl,
        finished_at: new Date().toISOString(),
      }).eq('id', id)

      return NextResponse.json({ ok: true, output_url: publicUrl, status: 'done' })
    }

    if (pollData.status === 'ERROR') {
      const errMsg = `FFmpeg 錯誤: ${pollData.error ?? 'unknown'}`
      await supabase.from('jobs').update({ step_video: 'failed', status: 'failed', error: errMsg }).eq('id', id)
      return NextResponse.json({ error: errMsg }, { status: 500 })
    }
    // PENDING / PROCESSING → continue polling
  }

  // Timeout — return ffmpegJobId so client can poll
  return NextResponse.json({ status: 'processing', ffmpeg_job_id: ffmpegJobId })
}
