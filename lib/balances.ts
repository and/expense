export interface Balance {
  fromUid: string;
  toUid: string;
  amount: number;
}

/**
 * Simplify a list of debts using graph reduction.
 * Computes net flow per node, then greedily matches largest creditor with
 * largest debtor to cancel opposing edges.
 */
export function simplifyDebts(balances: Balance[]): Balance[] {
  const net = new Map<string, number>();

  for (const { fromUid, toUid, amount } of balances) {
    net.set(fromUid, (net.get(fromUid) ?? 0) - amount);
    net.set(toUid, (net.get(toUid) ?? 0) + amount);
  }

  // Positive net = creditor (is owed), negative net = debtor (owes)
  const creditors: Array<{ uid: string; amount: number }> = [];
  const debtors: Array<{ uid: string; amount: number }> = [];

  for (const [uid, amount] of net.entries()) {
    if (amount > 0.005) creditors.push({ uid, amount });
    else if (amount < -0.005) debtors.push({ uid, amount: -amount });
  }

  creditors.sort((a, b) => b.amount - a.amount);
  debtors.sort((a, b) => b.amount - a.amount);

  const result: Balance[] = [];

  let ci = 0;
  let di = 0;

  while (ci < creditors.length && di < debtors.length) {
    const creditor = creditors[ci];
    const debtor = debtors[di];
    const settled = Math.min(creditor.amount, debtor.amount);

    result.push({
      fromUid: debtor.uid,
      toUid: creditor.uid,
      amount: Math.round(settled * 100) / 100,
    });

    creditor.amount -= settled;
    debtor.amount -= settled;

    if (creditor.amount < 0.005) ci++;
    if (debtor.amount < 0.005) di++;
  }

  return result;
}

/** Normalise an Indian mobile number to +91XXXXXXXXXX */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}
