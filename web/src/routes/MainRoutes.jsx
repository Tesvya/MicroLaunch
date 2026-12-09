import { PublicRoutes } from './PublicRoutes'
import { UserRoutes } from './UserRoutes'
import { EmployerRoutes } from './EmployerRoutes'
import { AdminRoutes } from './AdminRoutes'
export const MainRoutes = [
    ...PublicRoutes,
    ...UserRoutes,
    ...EmployerRoutes,
    ...AdminRoutes,
    { path: '*', element: <div className="flex min-h-screen items-center justify-center text-ink-muted">Page not found</div> }
]
