import axios from 'axios'
import { publicClientUrl, publicServerUrl } from '../../shared/utils/urls.js'

// Base URLs can be overridden with env vars (used by the automated tests to point at a mock gateway).
const paymongoBase = () => process.env.PAYMONGO_BASE_URL || 'https://api.paymongo.com/v1'
const paypalBase = () => process.env.PAYPAL_BASE_URL || (process.env.PAYPAL_MODE === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com')
const paymongoAuth = () => { const k = process.env.PAYMONGO_SECRET_KEY; if (!k) throw new Error('PAYMONGO_SECRET_KEY not configured'); return `Basic ${Buffer.from(k + ':').toString('base64')}` }

export const createPaymongoLink = async ({ amount, description, method, metadata = {} }) => {
    const r = await axios.post(`${paymongoBase()}/links`, { data: { attributes: { amount: Math.round(amount * 100), description, remarks: metadata?.referenceNumber || '' } } }, { headers: { Authorization: paymongoAuth(), 'Content-Type': 'application/json' } })
    const l = r.data.data
    return { provider: 'PAYMONGO', method, checkoutUrl: l.attributes.checkout_url, referenceId: l.id, status: 'PENDING', rawResponse: l }
}
export const retrievePaymongoLink = async (linkId) => {
    const r = await axios.get(`${paymongoBase()}/links/${linkId}`, { headers: { Authorization: paymongoAuth() } })
    const l = r.data.data
    return { referenceId: l.id, status: l.attributes.status === 'paid' ? 'SUCCESS' : 'PENDING', rawResponse: l }
}

let _pt = null, _pte = 0
const getPaypalToken = async () => {
    if (_pt && Date.now() < _pte) return _pt
    const ci = process.env.PAYPAL_CLIENT_ID, cs = process.env.PAYPAL_CLIENT_SECRET
    if (!ci || !cs) throw new Error('PayPal credentials not configured')
    const r = await axios.post(`${paypalBase()}/v1/oauth2/token`, 'grant_type=client_credentials', { headers: { Authorization: `Basic ${Buffer.from(`${ci}:${cs}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' } })
    _pt = r.data.access_token; _pte = Date.now() + (r.data.expires_in - 60) * 1000
    return _pt
}
export const createPaypalOrder = async ({ amount, description, referenceNumber }) => {
    const t = await getPaypalToken()
    // PayPal sends the buyer back to OUR SERVER first (so we can capture the payment), which then redirects to the site.
    const r = await axios.post(`${paypalBase()}/v2/checkout/orders`, {
        intent: 'CAPTURE',
        purchase_units: [{ reference_id: referenceNumber, description, amount: { currency_code: 'PHP', value: amount.toFixed(2) } }],
        application_context: { return_url: `${publicServerUrl()}/api/v1/payments/paypal/capture`, cancel_url: `${publicServerUrl()}/api/v1/payments/paypal/cancel`, landing_page: 'LOGIN', user_action: 'PAY_NOW' }
    }, { headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' } })
    const o = r.data
    return { provider: 'PAYPAL', method: 'PAYPAL', checkoutUrl: o.links.find((l) => l.rel === 'approve')?.href, referenceId: o.id, status: 'PENDING', rawResponse: o }
}
export const capturePaypalOrder = async (orderId) => {
    const t = await getPaypalToken()
    const r = await axios.post(`${paypalBase()}/v2/checkout/orders/${orderId}/capture`, {}, { headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' } })
    const o = r.data
    return { referenceId: o.id, status: o.status === 'COMPLETED' ? 'SUCCESS' : 'PENDING', rawResponse: o }
}
export const getPaypalOrder = async (orderId) => {
    const t = await getPaypalToken()
    const r = await axios.get(`${paypalBase()}/v2/checkout/orders/${orderId}`, { headers: { Authorization: `Bearer ${t}` } })
    return r.data
}

// ───────────── Payouts: MICROLAUNCH sends the worker's money after the employer's payment is confirmed ─────────────
const payoutCurrency = () => process.env.PAYPAL_PAYOUT_CURRENCY || 'PHP'
const failedItem = new Set(['FAILED', 'RETURNED', 'BLOCKED', 'REFUNDED', 'REVERSED', 'DENIED', 'CANCELED'])

/** PayPal Payouts: sends money to a PayPal email (sandbox: business account sends, personal account receives). */
export const createPaypalPayout = async ({ receiver, amount, note, senderBatchId }) => {
    const t = await getPaypalToken()
    const r = await axios.post(`${paypalBase()}/v1/payments/payouts`, {
        sender_batch_header: { sender_batch_id: senderBatchId, email_subject: 'You have a payment from MICROLAUNCH', email_message: note },
        items: [{ recipient_type: 'EMAIL', amount: { value: amount.toFixed(2), currency: payoutCurrency() }, receiver, note, sender_item_id: senderBatchId }]
    }, { headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', 'PayPal-Request-Id': senderBatchId } })
    const id = r.data?.batch_header?.payout_batch_id
    return { referenceId: id, status: 'PROCESSING', rawResponse: r.data }
}
/** Reads the real state of a PayPal payout. Returns SENT, FAILED (with a reason) or PROCESSING. */
export const getPaypalPayout = async (batchId) => {
    const t = await getPaypalToken()
    const r = await axios.get(`${paypalBase()}/v1/payments/payouts/${batchId}`, { headers: { Authorization: `Bearer ${t}` } })
    const batch = r.data?.batch_header?.batch_status, item = r.data?.items?.[0]
    const itemStatus = item?.transaction_status
    if (itemStatus === 'SUCCESS') return { status: 'SENT', rawResponse: r.data }
    if (failedItem.has(itemStatus) || ['DENIED', 'CANCELED'].includes(batch)) return { status: 'FAILED', reason: item?.errors?.message || item?.errors?.name || `PayPal reported ${itemStatus || batch}`, rawResponse: r.data }
    if (itemStatus === 'UNCLAIMED') return { status: 'PROCESSING', note: 'The PayPal account has not claimed the money yet.', rawResponse: r.data }
    return { status: batch === 'SUCCESS' && !item ? 'SENT' : 'PROCESSING', rawResponse: r.data }
}

// PayMongo Wallet transfers (GCash / Maya). Needs an activated PayMongo Wallet: PAYMONGO_WALLET_NUMBER is its account number.
// Written from PayMongo's "Send money" documentation (POST /v2/batch_transfers); verify against your own PayMongo test account.
const paymongoV2 = () => paymongoBase().replace(/\/v1\/?$/, '/v2')
const institutionCode = async (provider) => {
    const r = await axios.get(`${paymongoBase()}/wallets/receiving_institutions?provider=instapay`, { headers: { Authorization: paymongoAuth() } })
    const list = r.data?.data || r.data || []
    const want = provider === 'GCASH' ? /g[\s-]?cash/i : /maya|paymaya/i
    const hit = list.find((i) => want.test(i.name || i.attributes?.name || ''))
    const code = hit?.provider_code || hit?.attributes?.provider_code
    if (!code) throw new Error(`PayMongo does not list ${provider} as a receiving institution`)
    return code
}
export const createPaymongoTransfer = async ({ provider, number, name, amount, description }) => {
    const bic = await institutionCode(provider)
    const r = await axios.post(`${paymongoV2()}/batch_transfers`, { transfers: [{
        source_account: { number: process.env.PAYMONGO_WALLET_NUMBER, name: process.env.PAYMONGO_WALLET_NAME || 'MICROLAUNCH', bic: 'PAEYPHM2XXX' },
        destination_account: { number, name, bic },
        amount: Math.round(amount * 100), currency: 'PHP', provider: 'instapay', description
    }] }, { headers: { Authorization: paymongoAuth(), 'Content-Type': 'application/json' } })
    const tr = r.data?.transfers?.[0] || r.data?.data?.[0] || r.data
    return { referenceId: tr?.id || tr?.data?.id, status: 'PROCESSING', rawResponse: r.data }
}
export const getPaymongoTransfer = async (transferId) => {
    const r = await axios.get(`${paymongoV2()}/transfers/${transferId}`, { headers: { Authorization: paymongoAuth() } })
    const status = String(r.data?.status ?? r.data?.data?.attributes?.status ?? r.data?.data?.status ?? '').toLowerCase()
    if (status === 'succeeded') return { status: 'SENT', rawResponse: r.data }
    if (status === 'failed') return { status: 'FAILED', reason: r.data?.error || r.data?.failure_reason || 'PayMongo reported the transfer failed', rawResponse: r.data }
    return { status: 'PROCESSING', rawResponse: r.data }
}
