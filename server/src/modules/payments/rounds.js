// Which work round a payment belongs to. Payments made before rounds existed have no round field and count as round 1.
export const roundFilter = (round) => ({ round: (round || 1) === 1 ? { $in: [1, null] } : round })
