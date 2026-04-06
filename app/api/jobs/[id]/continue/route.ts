import { NextRequest, NextResponse } from 'next/server'

// Compatibility stub — pipeline is now client-driven, no server pause needed.
export async function POST(
  _req: NextRequest,
  _ctx: { params: Promise<{ id: string }> }
) {
  return NextResponse.json({ ok: true })
}
