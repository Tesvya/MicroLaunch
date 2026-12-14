import { CategoryBadges } from '../../../components/dashboard/CategoryBadges'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { LuPlus, LuPencil, LuTrash2, LuTriangleAlert } from 'react-icons/lu'
import { listMyListings, createListing, updateListing, deleteListing, getMyBusiness } from '../../../services/employer/employer.service'
import { ListingForm } from '../../../components/dashboard/ListingForm'
import { Card, Badge } from '../../../components/ui/Card'
import { Button } from '../../../components/ui/Button'

const TONE = { ACTIVE: 'success', DRAFT: 'neutral', CLOSED: 'neutral', SUSPENDED: 'danger' }

const EmployerListings = () => {
  const [listings, setListings] = useState([])
  const [verified, setVerified] = useState(true)
  const [isLoading, setIsLoading] = useState(true)
  const [formMode, setFormMode] = useState(null)
  const load = async () => {
    try {
      const [l, b] = await Promise.all([listMyListings(), getMyBusiness()])
      setListings(l.data?.properties?.sideHustles || []); setVerified(b.data?.properties?.employer?.verificationStatus === 'APPROVED')
    } catch { toast.error('Could not load your listings') } finally { setIsLoading(false) }
  }
  useEffect(() => { load() }, [])
  const handleCreate = async (data) => { await createListing(data); toast.success('Listing posted'); setFormMode(null); load() }
  const handleUpdate = async (data) => { await updateListing(formMode._id, data); toast.success('Listing updated'); setFormMode(null); load() }
  const handleDelete = async (id) => { if (!confirm('Delete this listing? Applicants will no longer see it.')) return; try { await deleteListing(id); toast.success('Listing deleted'); load() } catch (e) { toast.error(e?.response?.data?.message || 'Could not delete') } }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-ink-900">My Listings</h1><p className="mt-1 text-sm text-ink-muted">Post side-hustles and set how many applicants you need.</p></div>
        {!formMode && verified ? <Button variant="accent" onClick={() => setFormMode('create')}><LuPlus className="h-4 w-4" /> New listing</Button> : null}
      </div>
      {!verified && !isLoading ? (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-100/40 px-4 py-3 text-sm text-ink-900"><LuTriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" /><p>You can post listings once an administrator verifies your business. <Link to="/employer/business" className="font-medium underline">Go to My Business</Link></p></div>
      ) : null}
      {formMode === 'create' ? <Card><h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">New listing</h2><ListingForm onSubmit={handleCreate} onCancel={() => setFormMode(null)} /></Card>
        : formMode ? <Card><h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">Edit listing</h2><ListingForm initial={formMode} onSubmit={handleUpdate} onCancel={() => setFormMode(null)} /></Card> : null}
      {isLoading ? <p className="text-sm text-ink-muted">Loading listings...</p> : listings.length === 0 ? <p className="text-sm text-ink-muted">You have not posted anything yet.</p> : (
        <div className="space-y-3">{listings.map((s) => (
          <Card key={s._id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2"><h3 className="font-semibold text-ink-900">{s.title}</h3><Badge tone={TONE[s.status] || 'neutral'}>{s.status}</Badge><CategoryBadges sideHustle={s} /></div>
                <p className="line-clamp-1 text-sm text-ink-muted">{s.description}</p>
                <p className="mt-1 text-xs text-ink-muted">{s.openings ? `${s.approvedCount || 0} of ${s.openings} openings filled` : 'No opening limit set'}</p>
                {s.status === 'SUSPENDED' ? <p className="mt-2 rounded-lg bg-danger-100 px-3 py-2 text-sm text-danger-600">Suspended by an administrator. Reason: {s.moderation?.reason || 'not given'}</p> : null}
              </div>
              {s.status !== 'SUSPENDED' ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="ghost" className="border border-ink-faint/30" aria-label={`Edit ${s.title}`} onClick={() => setFormMode(s)}><LuPencil className="h-3.5 w-3.5" /></Button>
                  <Button size="sm" variant="ghost" className="border border-ink-faint/30 text-danger-600" aria-label={`Delete ${s.title}`} onClick={() => handleDelete(s._id)}><LuTrash2 className="h-3.5 w-3.5" /></Button>
                </div>
              ) : null}
            </div>
          </Card>
        ))}</div>
      )}
    </div>
  )
}
export default EmployerListings
