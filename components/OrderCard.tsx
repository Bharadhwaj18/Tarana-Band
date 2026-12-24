import type { CustomerOrder } from '@/lib/customerOrders';
import { orderNumber } from '@/lib/emailTemplates';
import { CARRIERS_LABEL, knownCarrier, trackingPage } from '@/lib/carriers';

// One order as the customer sees it: a full summary with status, tracking, what's in it, what was paid,
// contact, where it's going and how. Rendered on the server, so nothing here ships to the browser except the page.

const rupees = (n: number | string) => `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function day(iso: string | null | undefined) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
}

function dayAndTime(iso: string | null | undefined) {
  if (!iso) return '';
  const time = new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  return `${day(iso)} at ${time}`;
}

function Step({ done, label, date }: { done: boolean; label: string; date?: string }) {
  return (
    <li className={`flex-1 min-w-[120px] border-[3px] border-ink px-3 py-2 ${done ? 'bg-ink text-paper' : 'bg-white text-muted'}`}>
      <p className="gp-mono text-xs uppercase font-bold">{done ? '✓ ' : ''}{label}</p>
      <p className="gp-mono text-xs mt-0.5">{done ? date || '' : 'Not yet'}</p>
    </li>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-4 py-4 border-t-2 border-ink/15 first:border-t-0">
      <p className="gp-mono text-xs uppercase font-bold pt-0.5">{label}</p>
      <div className="text-[15px] leading-relaxed min-w-0 break-words">{children}</div>
    </div>
  );
}

export default function OrderCard({ order }: { order: CustomerOrder }) {
  const cancelled = order.status === 'cancelled';
  const shipped = order.status === 'shipped';
  const items = order.items || [];
  const place = [
    order.address_line1,
    order.address_line2,
    [order.city, order.state].filter(Boolean).join(', ') + (order.pincode ? ` – ${order.pincode}` : ''),
  ].filter(Boolean);
  // Until an order ships, the courier isn't decided: it goes with India Post or Delhivery
  const carrier = order.carrier || CARRIERS_LABEL;
  const trackingUrl = trackingPage(order.carrier);
  const trackingLabel = knownCarrier(order.carrier) || order.carrier || '';

  const subtotal = items.reduce((sum, item) => sum + Number(item.product?.price || 0) * (item.quantity || 1), 0);
  const total = Number(order.total_amount);
  // Shipping is whatever the total holds beyond the items (free today)
  const shipping = Math.max(0, Math.round((total - subtotal) * 100) / 100);
  const itemCount = items.reduce((sum, item) => sum + (item.quantity || 1), 0);

  const status = cancelled
    ? {
        title: 'Cancelled',
        note: order.refund_proof_url
          ? 'Your refund has been processed.'
          : 'Your money is being refunded to the way you paid. It usually shows up within 5 to 7 working days.',
        when: order.cancelled_at,
      }
    : shipped
      ? { title: 'Shipped', note: 'Your order is on its way.', when: order.shipped_at }
      : {
          title: 'Confirmed',
          note: "We're packing your order. You'll get an email with the tracking number as soon as it ships, and it will show up here too.",
          when: order.paid_at || order.created_at,
        };

  return (
    <article className="border-[3px] border-ink bg-white">
      {/* Order number, date, status */}
      <header className="flex flex-wrap items-start justify-between gap-3 p-5 sm:p-6 border-b-[3px] border-ink">
        <div>
          <p className="gp-mono text-base font-bold">ORDER {orderNumber(order.id)}</p>
          <p className="gp-mono text-xs text-muted mt-1">Placed {dayAndTime(order.paid_at || order.created_at)}</p>
        </div>
        <span
          className={`gp-mono text-xs uppercase font-bold px-3 py-1.5 border-[3px] border-ink ${
            cancelled ? 'bg-white text-ink' : shipped ? 'bg-ink text-paper' : 'bg-poster text-white'
          }`}
        >
          {status.title}
        </span>
      </header>

      {/* Where the order is */}
      <section className="p-5 sm:p-6 border-b-[3px] border-ink" aria-label="Order status">
        <p className="font-poster uppercase text-2xl leading-none">{status.title}</p>
        <p className="mt-2 text-[15px]">{status.note}</p>
        {status.when && <p className="gp-mono text-xs text-muted mt-1">{dayAndTime(status.when)}</p>}

        {!cancelled && (
          <ol className="flex flex-wrap gap-2 mt-4">
            <Step done label="Paid" date={day(order.paid_at || order.created_at)} />
            <Step done={shipped} label="Shipped" date={day(order.shipped_at)} />
          </ol>
        )}

        {shipped && order.tracking_number && (
          <div className="mt-4 bg-ink text-paper p-4">
            <p className="gp-mono text-xs uppercase font-bold text-[#FF6A5E]">{order.carrier ? `${order.carrier} tracking number` : 'Tracking number'}</p>
            <p className="gp-display text-2xl mt-1 break-all select-all">{order.tracking_number}</p>
            {trackingUrl && (
              <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="gp-mono text-sm underline mt-2 inline-block">
                Track on {trackingLabel} →
              </a>
            )}
          </div>
        )}
        {shipped && !order.tracking_number && (
          <p className="mt-4 text-[15px]">We didn&apos;t add a tracking number for this one. Write to us if you need help finding it.</p>
        )}

        {cancelled && order.cancellation_reason && <p className="mt-3 text-[15px]">Reason: {order.cancellation_reason}</p>}
        {cancelled && order.refund_proof_url && (
          <a href={order.refund_proof_url} target="_blank" rel="noopener noreferrer" className="gp-mono text-sm underline mt-2 inline-block">
            View refund proof →
          </a>
        )}
      </section>

      {/* What's in it and what was paid */}
      <section className="p-5 sm:p-6 border-b-[3px] border-ink" aria-label="Items">
        <p className="gp-mono text-xs uppercase font-bold mb-3">
          {itemCount} {itemCount === 1 ? 'item' : 'items'}
        </p>
        <ul>
          {items.map((item, i) => {
            const quantity = item.quantity || 1;
            const price = Number(item.product?.price || 0);
            const details = [item.size && item.size !== 'One Size' ? `Size ${item.size}` : null, item.product?.is_addon ? 'Add-on' : null]
              .filter(Boolean)
              .join(' · ');
            return (
              <li key={i} className="flex items-center gap-4 py-3 border-t-2 border-ink/15 first:border-t-0">
                <div className="relative shrink-0">
                  {item.product?.image_url ? (
                    <img src={item.product.image_url} alt="" className="w-16 h-16 object-cover border-2 border-ink" />
                  ) : (
                    <div className="w-16 h-16 border-2 border-ink bg-paper" />
                  )}
                  <span
                    className="absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1 rounded-full bg-ink text-paper gp-mono text-xs font-bold flex items-center justify-center"
                    aria-label={`Quantity ${quantity}`}
                  >
                    {quantity}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold leading-snug">{item.product?.name || 'Item'}</p>
                  {details && <p className="gp-mono text-xs text-muted mt-0.5">{details}</p>}
                </div>
                <p className="gp-mono text-sm whitespace-nowrap">
                  {price > 0 ? rupees(price * quantity) : item.product?.is_addon ? 'Free' : ''}
                </p>
              </li>
            );
          })}
        </ul>

        <dl className="mt-4 pt-4 border-t-2 border-dashed border-ink gp-mono text-sm space-y-1.5">
          <div className="flex justify-between gap-4">
            <dt>Subtotal</dt>
            <dd>{rupees(subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt>Shipping</dt>
            <dd>{shipping > 0 ? rupees(shipping) : 'Free'}</dd>
          </div>
          <div className="flex justify-between gap-4 pt-2 text-base font-bold">
            <dt>{cancelled ? 'Total (refunded)' : 'Total paid'}</dt>
            <dd>{rupees(total)}</dd>
          </div>
        </dl>
      </section>

      {/* Who, where, how */}
      <section className="px-5 sm:px-6 py-2" aria-label="Order details">
        <Detail label="Contact">
          <span className="block">{order.email}</span>
          {order.phone && <span className="block">{order.phone}</span>}
        </Detail>
        <Detail label={cancelled ? 'Was shipping to' : 'Ship to'}>
          <span className="block">{order.customer_name}</span>
          {place.map((line, i) => (
            <span key={i} className="block">{line}</span>
          ))}
          {!/\bindia\b/i.test(place.join(' ')) && <span className="block">India</span>}
        </Detail>
        <Detail label="Method">{carrier}</Detail>
        {order.gateway_payment_id && (
          <Detail label="Payment">
            <span className="block">{order.payment_gateway === 'phonepe' ? 'PhonePe' : 'Razorpay'}</span>
            <span className="block gp-mono text-xs text-muted break-all">{order.gateway_payment_id}</span>
          </Detail>
        )}
      </section>
    </article>
  );
}
