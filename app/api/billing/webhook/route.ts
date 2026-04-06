import { NextRequest, NextResponse } from 'next/server'

// ── Stripe Webhook (plug-in point) ───────────────────────────────────────────
// When ready:
// 1. Add STRIPE_WEBHOOK_SECRET to env
// 2. Handle events: checkout.session.completed, customer.subscription.updated/deleted
// 3. Update public.profiles: plan, stripe_customer_id, stripe_subscription_id, videos_limit
//
// import Stripe from 'stripe'
// import { createAdminClient } from '@/lib/supabase/admin'
//
// const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
//
// export async function POST(request: NextRequest) {
//   const sig = request.headers.get('stripe-signature')!
//   const body = await request.text()
//   let event: Stripe.Event
//   try {
//     event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!)
//   } catch { return NextResponse.json({ error: 'Invalid signature' }, { status: 400 }) }
//
//   const supabase = createAdminClient()
//
//   if (event.type === 'checkout.session.completed') {
//     const session = event.data.object as Stripe.Checkout.Session
//     const userId = session.metadata?.user_id
//     // update profiles: plan='pro', stripe_customer_id, videos_limit=100
//   }
//   // handle subscription updates, cancellations, etc.
//
//   return NextResponse.json({ received: true })
// }

export async function POST(_request: NextRequest) {
  return NextResponse.json({ received: true })
}
