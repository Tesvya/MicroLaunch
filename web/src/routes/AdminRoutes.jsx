import { ProtectedRoute } from './ProtectedRoute'
import { DashboardLayout } from '../components/layout/DashboardLayout'
import AdminOverview from '../pages/dashboard/admin/Overview'
import AdminEmployers from '../pages/dashboard/admin/Employers'
import AdminIdVerifications from '../pages/dashboard/admin/IdVerifications'
import AdminListings from '../pages/dashboard/admin/Listings'
import AdminApplications from '../pages/dashboard/admin/Applications'
import AdminTransactions from '../pages/dashboard/admin/Transactions'
import AdminPayouts from '../pages/dashboard/admin/Payouts'
import AdminDisputes from '../pages/dashboard/admin/Disputes'
import AdminUsers from '../pages/dashboard/admin/Users'
import AdminReports from '../pages/dashboard/admin/Reports'
import AdminActivityLogs from '../pages/dashboard/admin/ActivityLogs'
import Notifications from '../pages/dashboard/user/Notifications'
export const AdminRoutes = [
    {
        path: '/admin',
        element: <ProtectedRoute allowedRoles={['ADMIN']}><DashboardLayout variant="admin" /></ProtectedRoute>,
        children: [
            { path: 'dashboard', element: <AdminOverview /> },
            { path: 'employers', element: <AdminEmployers /> },
            { path: 'id-verification', element: <AdminIdVerifications /> },
            { path: 'listings', element: <AdminListings /> },
            { path: 'disputes', element: <AdminDisputes /> },
            { path: 'applications', element: <AdminApplications /> },
            { path: 'transactions', element: <AdminTransactions /> },
            { path: 'payouts', element: <AdminPayouts /> },
            { path: 'users', element: <AdminUsers /> },
            { path: 'reports', element: <AdminReports /> },
            { path: 'activity-logs', element: <AdminActivityLogs /> },
            { path: 'notifications', element: <Notifications /> }
        ]
    }
]
