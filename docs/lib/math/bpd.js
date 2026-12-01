/**
 * Big Pay Day modeling.
 *
 * Contract BIG_PAY_DAY = 352. Fulldata `payoutPerTshareHEX` on day 352 does NOT
 * show a ~3643 HEX/T-Share spike, so dashboards often add a separate credit.
 * Lunagray pulsechain-dashboard uses day 356 + 3643 HEX/T-Share.
 *
 * Default: trust fulldata daily sum only (bpdExtra = false).
 * Optional: add lunagray-style extra once if stake spans the credit day.
 */

export const CONTRACT_BPD_DAY = 352;
export const LUNAGRAY_BPD_DAY = 356;
export const LUNAGRAY_BPD_PER_TSHARE = 3643;

export function bpdExtraHex({
  tShares,
  startDay,
  endDay,
  enabled = false,
  creditDay = LUNAGRAY_BPD_DAY,
  perTShare = LUNAGRAY_BPD_PER_TSHARE,
}) {
  if (!enabled || !(tShares > 0)) return { hex: 0, applied: false, creditDay, perTShare };
  // Stake earns on days (lockedDay, dayEnd] — approximate: startDay is first earning day.
  const earns = startDay <= creditDay && endDay >= creditDay;
  if (!earns) return { hex: 0, applied: false, creditDay, perTShare };
  return { hex: tShares * perTShare, applied: true, creditDay, perTShare };
}
