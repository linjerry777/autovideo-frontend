import { NextResponse } from 'next/server'

const SOURCES = [
  { id: 'google',   label: 'Google News', icon: '🔍', default: true  },
]

export async function GET() {
  return NextResponse.json({
    sources:  SOURCES,
    defaults: SOURCES.filter(s => s.default).map(s => s.id),
  })
}
