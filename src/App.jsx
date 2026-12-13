// import { useEffect, useState } from 'react'
// import { supabase } from './supabase'
// import Login from './components/Login'
// import AdminDashboard from './components/AdminDashboard'
// import VolunteerDashboard from './components/VolunteerDashboard'

// function App() {
//   const [session, setSession] = useState(null)
//   const [loading, setLoading] = useState(true)
//   const [profile, setProfile] = useState(null)
//   const [error, setError] = useState('')

//   useEffect(() => {
//     async function loadSession() {
//       const {
//         data: { session },
//       } = await supabase.auth.getSession()

//       setSession(session)
//       setLoading(false)
//     }

//     loadSession()

//     const {
//       data: { subscription },
//     } = supabase.auth.onAuthStateChange((_event, session) => {
//       setSession(session)
//       setProfile(null)
//     })

//     return () => subscription.unsubscribe()
//   }, [])

//   useEffect(() => {
//     async function loadProfile() {
//       if (!session) {
//         setProfile(null)
//         return
//       }

//       setError('')

//       const { data, error } = await supabase
//         .from('profiles')
//         .select('full_name, role')
//         .eq('id', session.user.id)
//         .single()

//       if (error) {
//         setError(error.message)
//         setProfile(null)
//       } else {
//         setProfile(data)
//       }
//     }

//     loadProfile()
//   }, [session])

//   async function logout() {
//     await supabase.auth.signOut()
//     setProfile(null)
//   }

//   if (loading) {
//     return (
//       <div className="min-h-screen flex items-center justify-center">
//         Loading...
//       </div>
//     )
//   }

//   if (!session) {
//     return <Login />
//   }

//   if (error) {
//     return (
//       <div className="min-h-screen flex flex-col items-center justify-center p-6">
//         <p className="text-red-600 mb-4">{error}</p>
//         <button
//           onClick={logout}
//           className="bg-orange-700 text-white px-5 py-3 rounded-lg"
//         >
//           Logout
//         </button>
//       </div>
//     )
//   }

//   if (!profile) {
//     return (
//       <div className="min-h-screen flex items-center justify-center">
//         Loading profile...
//       </div>
//     )
//   }

//   if (profile.role === 'admin') {
//     return <AdminDashboard onLogout={logout} />
//   }

//   if (profile.role === 'volunteer') {
//     return <VolunteerDashboard onLogout={logout} />
//   }

//   // if (profile.role === 'volunteer') {
//   //   return (
//   //     <div className="min-h-screen flex items-center justify-center">
//   //       Volunteer Dashboard will be added next.
//   //     </div>
//   //   )
//   // }

//   return <div>Invalid user role. Please contact the administrator.</div>
// }

// export default App


import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom'

import { supabase } from './supabase'
import Login from './components/Login'
import AdminDashboard from './components/AdminDashboard'
import VolunteerDashboard from './components/VolunteerDashboard'
import MahaprasadPage from "./pages/public/MahaprasadPage";

function AppContent() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      setSession(session)
      setLoading(false)
    }

    loadSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setProfile(null)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    async function loadProfile() {
      if (!session) {
        setProfile(null)
        return
      }

      setError('')

      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, role')
        .eq('id', session.user.id)
        .single()

      if (error) {
        setError(error.message)
        setProfile(null)
      } else {
        setProfile(data)
      }
    }

    loadProfile()
  }, [session])

  async function logout() {
    await supabase.auth.signOut()
    setProfile(null)
  }

  function getDashboardPath() {
    if (profile?.role === 'admin') return '/admin'
    if (profile?.role === 'volunteer') return '/volunteer'
    return '/login'
  }

  function ProtectedRoute({ role, children }) {
    if (loading) {
      return <div className="min-h-screen flex items-center justify-center">Loading...</div>
    }

    if (!session) {
      return <Navigate to="/login" replace />
    }

    if (error) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6">
          <p className="text-red-600 mb-4">{error}</p>
          <button
            onClick={logout}
            className="bg-orange-700 text-white px-5 py-3 rounded-lg"
          >
            Logout
          </button>
        </div>
      )
    }

    if (!profile) {
      return <div className="min-h-screen flex items-center justify-center">Loading profile...</div>
    }

    if (profile.role !== role) {
      return <Navigate to={getDashboardPath()} replace />
    }

    return children
  }

  function LoginRoute() {
    if (loading) {
      return <div className="min-h-screen flex items-center justify-center">Loading...</div>
    }

    if (!session) return <Login />

    if (!profile) {
      return <div className="min-h-screen flex items-center justify-center">Loading profile...</div>
    }

    return <Navigate to={getDashboardPath()} replace />
  }

  return (
    <Routes>

      <Route
        path="/"
        element={<LoginRoute />}
      />

      {/* <Route
        path="/mahaprasad"
        element={
          <div className="min-h-screen bg-[#faf6ed] flex items-center justify-center p-6 text-center">
            <div>
              <h1 className="text-2xl font-bold text-[#702b24]">
                || श्री स्वामी समर्थ ||
              </h1>
              <h2 className="text-xl font-bold mt-3">
                Thursday Mahaprasad Seva
              </h2>
              <p className="text-slate-600 mt-3">
                Mahaprasad registration page is coming soon.
              </p>
            </div>
          </div>
        }
      /> */}

      <Route
        path="/mahaprasad"
        element={<MahaprasadPage />}
      />

      <Route path="/login" element={<LoginRoute />} />

      <Route
        path="/admin"
        element={
          <ProtectedRoute role="admin">
            <AdminDashboard onLogout={logout} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/volunteer"
        element={
          <ProtectedRoute role="volunteer">
            <VolunteerDashboard onLogout={logout} />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  )
}

export default App

