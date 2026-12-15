import { Badge } from '../ui/Card'
import { categoryLabel, subcategoryLabel } from '../../shared/categories'

/** The listing's category and subcategory as small tags. */
export const CategoryBadges = ({ sideHustle }) => {
  const cat = sideHustle?.category?.[0]
  if (!cat) return null
  return (
    <>
      <Badge tone="neutral">{categoryLabel(cat)}</Badge>
      {sideHustle.subcategory ? <Badge tone="neutral">{subcategoryLabel(cat, sideHustle.subcategory, sideHustle.subcategoryOther)}</Badge> : null}
    </>
  )
}
