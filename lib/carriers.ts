// The couriers an order can go with. Each order uses one of them; admin picks it when marking an order shipped,
// and the order page and shipped email show it with a link to that courier's tracking page.

export const CARRIERS = ['India Post', 'Delhivery'] as const;
export type Carrier = (typeof CARRIERS)[number];

/** Public pages where a customer pastes their tracking number */
const TRACKING_PAGES: Record<Carrier, string> = {
  'India Post': 'https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx',
  Delhivery: 'https://www.delhivery.com/tracking',
};

/** The known courier a free-typed name means, or null if it isn't one of ours */
export function knownCarrier(value: unknown): Carrier | null {
  const text = String(value ?? '').trim();
  if (/delhivery/i.test(text)) return 'Delhivery';
  if (/india\s*post/i.test(text)) return 'India Post';
  return null;
}

/** The courier's tracking page, or null for a courier we don't have one for */
export function trackingPage(carrier: unknown): string | null {
  const known = knownCarrier(carrier);
  return known ? TRACKING_PAGES[known] : null;
}

/** The text customers see where the courier isn't decided yet */
export const CARRIERS_LABEL = 'India Post or Delhivery';
