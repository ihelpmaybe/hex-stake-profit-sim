/** Early/late end penalties — wrapped from HEX-watch hexMath (protocol-shaped). */

export const LATE_PENALTY_GRACE_DAYS = 14;
export const LATE_PENALTY_SCALE_DAYS = 700;
export const EARLY_PENALTY_MIN_DAYS = 90;

export function earlyPenaltyDays(stakedDays) {
  const half = Math.floor((stakedDays + 1) / 2);
  return Math.max(half, EARLY_PENALTY_MIN_DAYS);
}

/** Principal + interest HEX numbers (not hearts). */
export function estimateEarlyPenaltyHex(principalHex, interestHex, stakedDays, servedDays) {
  const raw = principalHex + interestHex;
  if (!(servedDays > 0)) return raw;
  const scaled = (interestHex * earlyPenaltyDays(stakedDays)) / servedDays;
  return Math.min(scaled, raw);
}

export function estimateLatePenaltyHex(rawReturnHex, markDay, startDay, stakedDays) {
  const lateStart = startDay + stakedDays + LATE_PENALTY_GRACE_DAYS;
  const lateDays = markDay > lateStart ? markDay - lateStart : 0;
  if (lateDays <= 0) return 0;
  const penalty = (rawReturnHex * lateDays) / LATE_PENALTY_SCALE_DAYS;
  return Math.min(penalty, rawReturnHex);
}

/**
 * @returns {{ kind: 'none'|'early'|'late'|'mature', penaltyHex: number, netHex: number }}
 */
export function applyEndPenalties({
  principalHex,
  interestHex,
  startDay,
  stakedDays,
  markDay,
  maturityDay,
}) {
  const raw = principalHex + interestHex;
  if (markDay < maturityDay) {
    const served = Math.max(0, markDay - startDay + 1);
    // servedDays in contract sense ≈ days into stake; align with accrued.servedDays
    const penaltyHex = estimateEarlyPenaltyHex(principalHex, interestHex, stakedDays, served);
    return { kind: "early", penaltyHex, netHex: Math.max(0, raw - penaltyHex) };
  }
  const graceEnd = maturityDay + LATE_PENALTY_GRACE_DAYS;
  if (markDay <= graceEnd) {
    return { kind: "mature", penaltyHex: 0, netHex: raw };
  }
  const penaltyHex = estimateLatePenaltyHex(raw, markDay, startDay, stakedDays);
  return { kind: "late", penaltyHex, netHex: Math.max(0, raw - penaltyHex) };
}
