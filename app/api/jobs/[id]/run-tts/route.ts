import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'
import { pack } from 'msgpackr'
import { parseBuffer } from 'music-metadata'

const FISH_TTS_URL = 'https://api.fish.audio/v1/tts'

async function tts(text: string, apiKey: string, voiceId: string): Promise<Buffer> {
  const packed = pack({
    text,
    reference_id: voiceId,
    format:       'mp3',
    mp3_bitrate:  128,
    latency:      'normal',
  })

  const res = await fetch(FISH_TTS_URL, {
    method:  'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type':  'application/msgpack',
    },
    body: packed as unknown as BodyInit,
    signal: AbortSignal.timeout(30000),
  })

  if (!res.ok) {
    const err = await res.text().catch(() => res.status.toString())
    throw new Error(`Fish Audio TTS 失敗 (${res.status}): ${err}`)
  }

  return Buffer.from(await res.arrayBuffer())
}

async function getAudioDuration(buffer: Buffer): Promise<number> {
  try {
    const meta = await parseBuffer(buffer, { mimeType: 'audio/mpeg' })
    return meta.format.duration ?? estimateDuration(buffer)
  } catch {
    return estimateDuration(buffer)
  }
}

function estimateDuration(buffer: Buffer): number {
  // 128kbps MP3: bytes / 16000 ≈ seconds
  return buffer.byteLength / 16000
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  // Get job + settings
  const [{ data: job }, { data: settings }] = await Promise.all([
    supabase.from('jobs').select('*').eq('id', id).eq('user_id', user.id).single(),
    supabase.from('user_settings').select('*').eq('user_id', user.id).single(),
  ])

  if (!job) return NextResponse.json({ error: 'Job not found' }, { status: 404 })

  const fishKey   = settings?.fish_audio_key   || process.env.FISH_AUDIO_API_KEY
  const fishVoice = settings?.fish_audio_voice  || process.env.FISH_AUDIO_VOICE_ID
  if (!fishKey || !fishVoice) {
    return NextResponse.json({ error: 'Fish Audio API Key / Voice ID 未設定' }, { status: 400 })
  }

  const newsItems: Array<{ script?: string; summary?: string; source_url?: string }> =
    job.news_items ?? []

  if (newsItems.length === 0) {
    return NextResponse.json({ error: '沒有新聞腳本可以生成語音' }, { status: 400 })
  }

  // Mark audio step as running
  await supabase.from('jobs').update({ step_audio: 'running' }).eq('id', id)

  const audioData: Array<{ url: string; duration: number }> = []

  try {
    for (let i = 0; i < newsItems.length; i++) {
      const script = newsItems[i].script || newsItems[i].summary || ''
      if (!script) { audioData.push({ url: '', duration: 0 }); continue }

      const audioBuffer = await tts(script, fishKey, fishVoice)
      const duration    = await getAudioDuration(audioBuffer)

      // Upload to Supabase Storage
      const path = `${user.id}/jobs/${id}/audio_${String(i + 1).padStart(2, '0')}.mp3`
      const { error: uploadError } = await supabase.storage
        .from('autovideo')
        .upload(path, audioBuffer, {
          contentType: 'audio/mpeg',
          upsert:      true,
        })

      if (uploadError) throw new Error(`Storage upload failed: ${uploadError.message}`)

      const { data: { publicUrl } } = supabase.storage.from('autovideo').getPublicUrl(path)
      audioData.push({ url: publicUrl, duration: Math.round(duration * 100) / 100 })
    }
  } catch (e) {
    await supabase.from('jobs').update({ step_audio: 'failed', status: 'failed', error: String(e) }).eq('id', id)
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }

  await supabase.from('jobs').update({ step_audio: 'done', audio_data: audioData }).eq('id', id)
  return NextResponse.json({ ok: true, audio_data: audioData })
}
