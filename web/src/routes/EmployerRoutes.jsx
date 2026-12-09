import { ProtectedRoute } from './ProtectedRoute'
import { DashboardLayout } from '../components/layout/DashboardLayout'
import EmployerOverview from '../pages/dashboard/employer/Overview'
import EmployerBusiness from '../pages/dashboard/employer/MyBusiness'
import EmployerListings from '../pages/dashboard/employer/Listings'
import EmployerApplicants from '../pages/dashboard/employer/Applicants'
import EmployerPayments from '../pages/dashboard/employer/Payments'
import MyReports from '../pages/dashboard/shared/MyReports'
import Notifications from '../pages/dashboard/user/Notifications'
export const EmployerRoutes = [
    {
        path: '/employer',
        element: <ProtectedRoute allowedRoles={['EMPLOYER']}><DashboardLayout variant="employer" /></ProtectedRoute>,
        children: [
            { path: 'dashboard', element: <EmployerOverview /> },
            { path: 'business', element: <EmployerBusiness /> },
            { path: 'listings', element: <EmployerListings /> },
            { path: 'applicants', element: <EmployerApplicants /> },
            { path: 'payments', element: <EmployerPayments /> },
            { path: 'reports', element: <MyReports /> },
            { path: 'notifications', element: <Notifications /> }
        ]
    }
]
