'use client';

import { useState } from 'react';
import FramedImage from './FramedImage';
import { ONE_SIZE, type Product } from './ProductCard';

interface AddonOfferProps {
  addon: Product;
  /** How many of each size of this add-on are already in the bag */
  inBag: Record<string, number>;
  /** How many more of it the bag allows (it can't outnumber its main items) */
  room: number;
  onAdd: (product: Product, size: string) => void;
}

/** One add-on offered inside the bag: photo, price (or Free), a size if it has several, and an Add button */
export default function AddonOffer({ addon, inBag, room, onAdd }: AddonOfferProps) {
  const stock = addon.size_stock;
  const tracksSizes = !!stock && Object.keys(stock).length > 0;
  // Sizes that still have some left after what's already in the bag
  const sizes = tracksSizes ? Object.keys(stock!).filter((s) => (stock![s] ?? 0) > (inBag[s] || 0)) : [ONE_SIZE];
  const [chosen, setChosen] = useState('');
  const size = sizes.includes(chosen) ? chosen : sizes[0];
  const image = addon.image_urls?.[0] || addon.image_url;
  const free = Number(addon.price) === 0;

  if (!size || room <= 0) return null;

  return (
    <li className="flex flex-wrap items-center gap-4 p-5 border-t-2 border-ink first:border-t-0">
      {image && (
        <FramedImage src={image} alt="" position={addon.image_positions?.[0]} aspect={1} className="w-16 h-16 border-2 border-ink" />
      )}
      <div className="flex-[1_1_160px] min-w-0">
        <p className="font-poster uppercase text-xl leading-tight">{addon.name}</p>
        <p className="gp-mono text-sm mt-1">{free ? 'Free with your order' : `+ ₹${Number(addon.price).toFixed(0)}`}</p>
      </div>
      {sizes.length > 1 && (
        <label className="gp-mono text-xs uppercase">
          <span className="sr-only">Size for {addon.name}</span>
          <select
            value={size}
            onChange={(e) => setChosen(e.target.value)}
            className="gp-input min-h-[44px] py-0"
            aria-label={`Size for ${addon.name}`}
          >
            {sizes.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      )}
      <button type="button" onClick={() => onAdd(addon, size)} className="gp-btn gp-btn-red min-h-[44px]">
        Add
      </button>
    </li>
  );
}
