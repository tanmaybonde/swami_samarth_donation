import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import Login from './components/Login'
import AdminDashboard from './components/AdminDashboard'
import VolunteerDashboard from './components/VolunteerDashboard'

function App() {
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    )
  }

  if (!session) {
    return <Login />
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
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading profile...
      </div>
    )
  }

  if (profile.role === 'admin') {
    return <AdminDashboard onLogout={logout} />
  }

  if (profile.role === 'volunteer') {
    return <VolunteerDashboard onLogout={logout} />
  }

  // if (profile.role === 'volunteer') {
  //   return (
  //     <div className="min-h-screen flex items-center justify-center">
  //       Volunteer Dashboard will be added next.
  //     </div>
  //   )
  // }

  return <div>Invalid user role. Please contact the administrator.</div>
}

export default App
