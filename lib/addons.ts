/**
 * Add-ons are small items (posters, badges) that can't be bought on their own: they go with a main product.
 * The same rules run in the shop's bag (to offer and trim add-ons) and on the server at checkout (to enforce them).
 *
 * Settings live on the add-on's product in admin:
 *  - is_addon             the product is an add-on
 *  - addon_max_per_item   how many of it each main item allows (1 by default; raise it to give more away)
 *  - addon_only_with      optional list of main products it goes with; empty means any main product
 */

export interface AddonFields {
  is_addon?: boolean | null;
  addon_max_per_item?: number | null;
  addon_only_with?: string[] | null;
}

export interface AddonRuleProduct extends AddonFields {
  id: string;
  name?: string;
}

export interface BagLine {
  product: AddonRuleProduct;
  size: string;
  quantity: number;
}

export const isAddon = (product: AddonFields): boolean => !!product.is_addon;

/** How many main items in the bag this add-on can go with */
export function matchingMainItems(addon: AddonFields, lines: BagLine[]): number {
  const only = addon.addon_only_with && addon.addon_only_with.length > 0 ? new Set(addon.addon_only_with) : null;
  return lines
    .filter((line) => !isAddon(line.product) && (!only || only.has(line.product.id)))
    .reduce((sum, line) => sum + line.quantity, 0);
}

/** The most of this add-on (all sizes together) the bag may hold */
export function addonAllowance(addon: AddonFields, lines: BagLine[]): number {
  const perItem = Math.max(1, Math.floor(Number(addon.addon_max_per_item) || 1));
  return perItem * matchingMainItems(addon, lines);
}

/** How many of this add-on (all sizes together) are in the bag now */
export function addonCount(addonId: string, lines: BagLine[]): number {
  return lines.filter((line) => line.product.id === addonId).reduce((sum, line) => sum + line.quantity, 0);
}

/**
 * Trims add-on lines so none outnumber what its main items allow, and drops add-ons whose main item was removed.
 * Returns the same array when nothing needed changing.
 */
export function enforceAddonRules<T extends BagLine>(lines: T[]): T[] {
  const room = new Map<string, number>();
  const result: T[] = [];
  let changed = false;

  for (const line of lines) {
    if (!isAddon(line.product)) {
      result.push(line);
      continue;
    }
    const id = line.product.id;
    if (!room.has(id)) room.set(id, addonAllowance(line.product, lines));
    const left = room.get(id)!;
    const quantity = Math.min(line.quantity, left);
    room.set(id, left - quantity);
    if (quantity !== line.quantity) changed = true;
    if (quantity > 0) result.push(quantity === line.quantity ? line : { ...line, quantity });
  }
  return changed ? result : lines;
}

/** For checkout: a message for the customer if an add-on breaks the rules, otherwise null */
export function addonProblem(lines: BagLine[]): string | null {
  const seen = new Set<string>();
  for (const line of lines) {
    if (!isAddon(line.product) || seen.has(line.product.id)) continue;
    seen.add(line.product.id);

    const name = line.product.name || 'An add-on';
    const allowed = addonAllowance(line.product, lines);
    const inBag = addonCount(line.product.id, lines);
    if (inBag <= allowed) continue;

    if (allowed === 0) {
      return `${name} is an add-on and can only be ordered together with a main product.`;
    }
    return `You can add up to ${allowed} ${name} to this order. Please update your bag.`;
  }
  return null;
}
