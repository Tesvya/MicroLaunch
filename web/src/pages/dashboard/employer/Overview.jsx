import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LuBadgeCheck, LuClock, LuTriangleAlert } from 'react-icons/lu'
import { getMyBusiness, listMyListings, listApplicants, listEmployerPayments } from '../../../services/employer/employer.service'
import { Card } from '../../../components/ui/Card'

const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`
const Tile = ({ label, value, to, hint }) => (
  <Link to={to}><Card className="h-full transition-colors hover:border-ink-900/30"><p className="text-xs text-ink-muted">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums text-ink-900">{value}</p>{hint ? <p className="mt-1 text-xs text-ink-muted">{hint}</p> : null}</Card></Link>
)
const EmployerOverview = () => {
  const [d, setD] = useState(null)
  useEffect(() => {
    Promise.all([getMyBusiness(), listMyListings(), listApplicants(), listEmployerPayments()]).then(([b, l, a, p]) => {
      const apps = a.data?.properties?.applications || [], tx = p.data?.properties?.transactions || []
      setD({
        status: b.data?.properties?.employer?.verificationStatus || null,
        listings: (l.data?.properties?.sideHustles || []).filter((s) => s.status === 'ACTIVE').length,
        pending: apps.filter((x) => x.applicationStatus === 'PENDING').length,
        review: apps.filter((x) => x.applicationStatus === 'SUBMITTED').length,
        toPay: apps.filter((x) => x.applicationStatus === 'COMPLETED' && !x.payment).length,
        paid: tx.filter((t) => t.status === 'SUCCESS').reduce((s, t) => s + t.amount, 0)
      })
    }).catch(() => setD({ status: null }))
  }, [])
  if (!d) return <p className="text-sm text-ink-muted">Loading...</p>
  const banner = d.status === 'APPROVED' ? { icon: LuBadgeCheck, tone: 'border-success-600/30 bg-success-100/50 text-success-600', text: 'Your business is verified.' }
    : d.status === 'PENDING' ? { icon: LuClock, tone: 'border-amber-500/30 bg-amber-100/40 text-ink-900', text: 'Your business is waiting for verification by an administrator.' }
    : { icon: LuTriangleAlert, tone: 'border-amber-500/30 bg-amber-100/40 text-ink-900', text: d.status === 'REJECTED' ? 'Your business was not approved. Open My Business to fix it and submit again.' : 'Submit your business details so an administrator can verify you. You cannot post listings until then.' }
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold text-ink-900">Employer Overview</h1><p className="mt-1 text-sm text-ink-muted">What needs your attention today.</p></div>
      <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${banner.tone}`}><banner.icon className="mt-0.5 h-4 w-4 shrink-0" /><p>{banner.text}{d.status !== 'APPROVED' ? <> <Link to="/employer/business" className="underline">My Business</Link></> : null}</p></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Tile label="Active listings" value={d.listings} to="/employer/listings" />
        <Tile label="Applicants to review" value={d.pending} to="/employer/applicants" hint="Approve or reject, with a message" />
        <Tile label="Work waiting for verification" value={d.review} to="/employer/applicants" hint="Workers submitted proof" />
        <Tile label="Verified work to pay" value={d.toPay} to="/employer/applicants" hint="Pay the worker" />
        <Tile label="Total paid" value={peso(d.paid)} to="/employer/payments" />
      </div>
    </div>
  )
}
export default EmployerOverview
