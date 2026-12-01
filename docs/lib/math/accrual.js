import { bpdExtraHex } from "./bpd.js";

/**
 * Sum payoutPerTshareHEX over served days [startDay, endDayInclusive].
 */
export function sumPayoutPerTShare(byDay, startDay, endDayInclusive) {
  let sum = 0;
  let days = 0;
  let missing = 0;
  for (let d = startDay; d <= endDayInclusive; d++) {
    const row = byDay.get(d);
    if (!row || row.payoutPerTshareHEX == null || Number.isNaN(row.payoutPerTshareHEX)) {
      missing += 1;
      continue;
    }
    sum += Number(row.payoutPerTshareHEX);
    days += 1;
  }
  return { sum, days, missing };
}

export function accrueStake({
  principalHex,
  tShares,
  byDay,
  startDay,
  stakeDays,
  todayDay,
  bpdExtra = false,
}) {
  const maturityDay = startDay + stakeDays - 1;
  const endDay = Math.min(maturityDay, todayDay, maxDay(byDay));
  const served = Math.max(0, endDay - startDay + 1);
  const { sum, days, missing } = sumPayoutPerTShare(byDay, startDay, endDay);
  const interestFromDaily = tShares * sum;
  const bpd = bpdExtraHex({
    tShares,
    startDay,
    endDay,
    enabled: bpdExtra,
  });
  const interestHex = interestFromDaily + bpd.hex;
  const endHex = principalHex + interestHex;
  return {
    startDay,
    maturityDay,
    endDay,
    servedDays: served,
    payoutDaysCounted: days,
    payoutDaysMissing: missing,
    stillLocked: endDay < maturityDay,
    cumPayoutPerTShare: sum,
    interestFromDaily,
    bpd,
    interestHex,
    endHex,
  };
}

function maxDay(byDay) {
  let m = 0;
  for (const d of byDay.keys()) if (d > m) m = d;
  return m;
}
