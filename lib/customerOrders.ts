import { createClient } from '@supabase/supabase-js';

// What a customer is allowed to see about their own orders. Server-only: it uses the service key, so the
// columns are listed here on purpose (nothing internal such as Rigly sync state is ever sent to the browser).

export interface CustomerOrder {
  id: string;
  status: 'confirmed' | 'shipped' | 'cancelled';
  items: Array<{ product?: { id?: string; name?: string; price?: number; image_url?: string | null; is_addon?: boolean }; size?: string; quantity?: number }>;
  total_amount: number;
  customer_name: string;
  email: string;
  phone: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  paid_at: string | null;
  created_at: string;
  shipped_at: string | null;
  tracking_number: string | null;
  carrier: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  refund_proof_url: string | null;
  gateway_payment_id: string | null;
  payment_gateway: string | null;
}

const COLUMNS =
  'id,status,items,total_amount,customer_name,email,phone,address_line1,address_line2,city,state,pincode,paid_at,created_at,shipped_at,tracking_number,carrier,cancelled_at,cancellation_reason,refund_proof_url,gateway_payment_id,payment_gateway';

// Orders that were never paid (abandoned or failed checkouts) are not "orders" to a customer
const VISIBLE_STATUSES = ['confirmed', 'shipped', 'cancelled'];

function db() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Supabase is not configured.');
  }
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function looksLikeEmail(value: string) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/** All paid orders placed with this email address (matched without caring about upper/lower case), newest first */
export async function ordersForEmail(email: string): Promise<CustomerOrder[]> {
  const wanted = email.trim();
  if (!looksLikeEmail(wanted)) return [];
  // ilike treats % and _ as wildcards, and _ is common in email addresses, so escape them
  const pattern = wanted.replace(/[\\%_]/g, (c) => `\\${c}`);
  const { data, error } = await db()
    .from('merch_orders')
    .select(COLUMNS)
    .ilike('email', pattern)
    .in('status', VISIBLE_STATUSES)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  // Belt and braces: only keep exact matches
  const orders = ((data as any[]) || []).filter((o) => String(o.email || '').trim().toLowerCase() === wanted.toLowerCase());
  return withPhotos(orders);
}

export async function orderById(id: string): Promise<CustomerOrder | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await db().from('merch_orders').select(COLUMNS).eq('id', id).in('status', VISIBLE_STATUSES).maybeSingle();
  if (!data) return null;
  const [order] = await withPhotos([data as CustomerOrder]);
  return order;
}

/**
 * Older orders saved the product's single image_url, which is empty for products whose photos are in the
 * image_urls list. Fill in a photo for those from the product as it is now (first photo), so every line shows one.
 */
async function withPhotos(orders: CustomerOrder[]): Promise<CustomerOrder[]> {
  const missing = new Set<string>();
  for (const order of orders) {
    for (const item of order.items || []) {
      if (!item.product?.image_url && item.product?.id) missing.add(item.product.id);
    }
  }
  if (missing.size === 0) return orders;

  const { data } = await db().from('merchandise').select('id, image_url, image_urls').in('id', Array.from(missing));
  const photoFor = new Map<string, string>();
  for (const product of (data as any[]) || []) {
    const photo = (Array.isArray(product.image_urls) && product.image_urls.find(Boolean)) || product.image_url;
    if (photo) photoFor.set(product.id, photo);
  }

  return orders.map((order) => ({
    ...order,
    items: (order.items || []).map((item) =>
      !item.product?.image_url && item.product?.id && photoFor.has(item.product.id)
        ? { ...item, product: { ...item.product, image_url: photoFor.get(item.product.id) } }
        : item
    ),
  }));
}
