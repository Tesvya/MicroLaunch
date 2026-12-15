import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LuSearch } from 'react-icons/lu'
import { useSideHustlesStore } from '../../../store/user/sidehustles.store'
import { FavoriteButton } from '../../../components/dashboard/FavoriteButton'
import { OpeningsBadge } from '../../../components/dashboard/OpeningsBadge'
import { Card, Badge } from '../../../components/ui/Card'
import { Input, Select } from '../../../components/ui/Input'
import { CategoryBadges } from '../../../components/dashboard/CategoryBadges'
import { CATEGORIES, subcategoriesOf } from '../../../shared/categories'
const formatPay = (s) => { const sfx = s.payType === 'HOURLY' ? '/hr' : ''; return s.payAmountMin && s.payAmountMax && s.payAmountMin !== s.payAmountMax ? `\u20b1${s.payAmountMin}\u2013${s.payAmountMax}${sfx}` : `\u20b1${s.payAmountMin || s.payAmountMax || 0}${sfx}` }
const Explore = () => {
  const { sideHustles, hiddenForAccessibility = 0, isLoading, fetchSideHustles } = useSideHustlesStore()
  const [showAll, setShowAll] = useState(false)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [subcategory, setSubcategory] = useState('')
  useEffect(() => { const t = setTimeout(() => fetchSideHustles({ ...(search ? { search } : {}), ...(category ? { category } : {}), ...(subcategory ? { subcategory } : {}), ...(showAll ? { showAll: 'true' } : {}) }), 300); return () => clearTimeout(t) }, [search, category, subcategory, showAll])
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-semibold text-ink-900">Browse Side-Hustles</h1><p className="mt-1 text-sm text-ink-muted">All currently active opportunities on MICROLAUNCH.</p></div>
      <div className="flex flex-wrap gap-3">
        <div className="relative w-full max-w-sm"><LuSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" /><Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title..." className="pl-10" /></div>
        <div className="w-full sm:w-56"><Select aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setSubcategory('') }}><option value="">All categories</option>{CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select></div>
        {category ? <div className="w-full sm:w-56"><Select aria-label="Subcategory" value={subcategory} onChange={(e) => setSubcategory(e.target.value)}><option value="">All subcategories</option>{subcategoriesOf(category).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select></div> : null}
      </div>
      {hiddenForAccessibility > 0 || showAll ? <p className="text-sm text-ink-muted">{showAll ? 'Showing every listing. Jobs that need something your verified disability rules out are marked.' : `${hiddenForAccessibility} listing${hiddenForAccessibility === 1 ? ' is' : 's are'} hidden because ${hiddenForAccessibility === 1 ? 'it needs' : 'they need'} something your verified disability rules out.`} <button type="button" className="underline" onClick={() => setShowAll(!showAll)}>{showAll ? 'Hide them again' : 'Show them anyway'}</button></p> : null}
      {isLoading ? <p className="text-sm text-ink-muted">Loading listings...</p>
        : sideHustles.length === 0 ? <Card><p className="text-sm text-ink-muted">No listings match your search or filters.</p></Card>
        : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{sideHustles.map((s) => (
            <Link key={s._id} to={`/app/explore/${s._id}`}><Card className="relative h-full transition-shadow hover:shadow-md">
              <div className="absolute right-3 top-3"><FavoriteButton sideHustleId={s._id} variant="icon" /></div>
              <div className="mb-2 flex flex-wrap items-center gap-2">{s.accessConflicts?.length ? <Badge tone="danger">May not suit your disability</Badge> : null}<Badge tone="amber">{s.workMode}</Badge><Badge tone="neutral">{s.payType.replace('_',' ')}</Badge><CategoryBadges sideHustle={s} /></div>
              <h3 className="text-base font-semibold text-ink-900">{s.title}</h3>
              <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{s.description}</p>
              <p className="mt-3 text-sm font-medium text-success-600">{formatPay(s)}</p>
              <div className="mt-2"><OpeningsBadge sideHustle={s} /></div>
            </Card></Link>
          ))}</div>}
    </div>
  )
}
export default Explore
