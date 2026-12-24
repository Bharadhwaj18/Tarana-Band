import { NextRequest, NextResponse } from 'next/server';
import { isRiglyRequest } from '@/lib/rigly';
import { sendEmail } from '@/lib/email';
import { offlineOrderCancelledEmail, offlineOrderShippedEmail, type OfflineOrder } from '@/lib/emailTemplates';
import { knownCarrier } from '@/lib/carriers';

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

// Orders taken offline live only in Rigly. When one is shipped or cancelled there, Rigly asks this site to email the
// customer, so they get the same emails as people who order from the shop. Nothing is saved here.
export async function POST(request: NextRequest) {
  if (!isRiglyRequest(request.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const kind = body?.kind;
  const o = body?.order;
  const to = text(o?.email, 320);
  const id = text(o?.id, 100);
  if ((kind !== 'shipped' && kind !== 'cancelled') || !id || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return NextResponse.json({ error: 'Unknown email.' }, { status: 400 });
  }

  const order: OfflineOrder = {
    id,
    customer_name: text(o.customerName, 200),
    address: text(o.address, 1000),
    city: text(o.city, 120),
    state: text(o.state, 120),
    pincode: text(o.pincode, 20),
    total_amount: Number(o.total) || 0,
    payment: o.payment === 'giveaway' || o.payment === 'unpaid' ? o.payment : 'paid',
    items: (Array.isArray(o.lines) ? o.lines : []).slice(0, 100).map((l: any) => ({
      product: { name: text(l?.item, 200) || 'Item', price: Number(l?.price) || 0 },
      size: text(l?.label, 100),
      quantity: Number(l?.qty) || 1,
    })),
  };
  const email = kind === 'shipped'
    ? offlineOrderShippedEmail(order, text(body.tracking, 200) || null, knownCarrier(body.carrier))
    : offlineOrderCancelledEmail(order, text(body.reason, 1000) || null);
  return NextResponse.json({ ok: true, emailSent: await sendEmail({ to, ...email }) });
}
