// Work can be paid in rounds. These helpers keep "which payment belongs to the current round" in one place.
export const summarizePayments = (apps, txs) => {
    const out = new Map(apps.map((a) => [String(a._id), { round: a.round || 1, payment: null, paidRounds: 0, totalPaid: 0 }]))
    for (const t of txs) {
        const s = out.get(String(t.applicationId)); if (!s) continue
        if (t.status === 'SUCCESS') { s.paidRounds += 1; s.totalPaid = Math.round((s.totalPaid + (t.amount || 0)) * 100) / 100 }
        if ((t.round || 1) === s.round && s.payment?.status !== 'SUCCESS') s.payment = t // the current round's payment; a paid one always wins
    }
    return out
}
