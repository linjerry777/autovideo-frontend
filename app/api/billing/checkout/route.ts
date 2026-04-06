import { NextRequest, NextResponse } from 'next/server'

// ── Stripe Checkout (plug-in point) ──────────────────────────────────────────
// When ready to add billing:
// 1. npm install stripe
// 2. Add STRIPE_SECRET_KEY to env
// 3. Uncomment and implement the code below
//
// import Stripe from 'stripe'
// import { createClient } from '@/lib/supabase/server'
//
// const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
//
// export async function POST(request: NextRequest) {
//   const supabase = await createClient()
//   const { data: { user } } = await supabase.auth.getUser()
//   if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
//
//   const { plan } = await request.json()
//   const PRICES = { pro: 'price_xxx', business: 'price_yyy' }
//
//   const session = await stripe.checkout.sessions.create({
//     customer_email: user.email,
//     line_items: [{ price: PRICES[plan as keyof typeof PRICES], quantity: 1 }],
//     mode: 'subscription',
//     success_url: `${request.nextUrl.origin}/?success=true`,
//     cancel_url: `${request.nextUrl.origin}/pricing`,
//     metadata: { user_id: user.id },
//   })
//   return NextResponse.json({ url: session.url })
// }

export async function POST(_request: NextRequest) {
  return NextResponse.json({ error: 'Billing not yet configured' }, { status: 501 })
}
