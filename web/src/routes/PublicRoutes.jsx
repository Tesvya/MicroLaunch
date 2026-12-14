import Landing from '../pages/public/Landing'
import Contact from '../pages/public/Contact'
import Terms from '../pages/public/Terms'
import Login from '../pages/auth/Login'
import Register from '../pages/auth/Register'
import ForgotPassword from '../pages/auth/ForgotPassword'
import ResetPassword from '../pages/auth/ResetPassword'
import VerifyEmail from '../pages/auth/VerifyEmail'
import DemoPay from '../pages/public/DemoPay'
export const PublicRoutes = [
    { path: '/', element: <Landing /> },
    { path: '/contact', element: <Contact /> },
    { path: '/terms', element: <Terms /> },
    { path: '/demo-pay/:token', element: <DemoPay /> },
    { path: '/login', element: <Login /> },
    { path: '/register', element: <Register /> },
    { path: '/verify-email', element: <VerifyEmail /> },
    { path: '/forgot-password', element: <ForgotPassword /> },
    { path: '/reset-password', element: <ResetPassword /> }
]
