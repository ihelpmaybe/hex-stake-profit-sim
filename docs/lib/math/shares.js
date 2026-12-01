/** Classic HEX LPB/BPB share mint — wrapped from hex-com/hex-math.js (Hearts bigint). */

export const HEART = 100000000n;
export const LPB = 1820n;
export const LPB_MAX_DAYS = 3640n;
export const MAX_DAYS = 5555n;
export const BPB_MAX_HEARTS = 150000000n * HEART;
export const BPB = (BPB_MAX_HEARTS * 100n) / 10n;
export const SHARE_SCALE = 100000n;

export function bonusHearts(hearts, days) {
  let extra = 0n;
  if (days > 1n) extra = days <= LPB_MAX_DAYS ? days - 1n : LPB_MAX_DAYS;
  const capped = hearts <= BPB_MAX_HEARTS ? hearts : BPB_MAX_HEARTS;
  return (hearts * (extra * BPB + capped * LPB)) / (LPB * BPB);
}

/**
 * T-Shares from HEX amount using fulldata `tshareRateHEX` (HEX per T-Share).
 * Applies LPB/BPB bonuses as effective HEX before dividing by rate.
 */
export function tSharesFromHex(hexAmount, stakeDays, tshareRateHex) {
  if (!(hexAmount > 0) || !(tshareRateHex > 0) || !(stakeDays >= 1)) return 0;
  const hearts = BigInt(Math.round(hexAmount * 1e8));
  const days = BigInt(Math.min(Math.max(1, Math.floor(stakeDays)), Number(MAX_DAYS)));
  const bonus = bonusHearts(hearts, days);
  const effectiveHex = Number(hearts + bonus) / 1e8;
  return effectiveHex / tshareRateHex;
}

export function effectiveHexWithBonus(hexAmount, stakeDays) {
  const hearts = BigInt(Math.round(hexAmount * 1e8));
  const days = BigInt(Math.min(Math.max(1, Math.floor(stakeDays)), Number(MAX_DAYS)));
  return Number(hearts + bonusHearts(hearts, days)) / 1e8;
}
