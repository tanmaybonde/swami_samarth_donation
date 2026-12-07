
import { useState } from 'react'
import { supabase } from '../supabase'

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setError(error.message)
    }

    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-[#faf6ed] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-orange-100 p-8">
        <div className="text-center mb-8">


          <div className="text-center mb-3">

            {/* Swami Samarth Logo */}
            {/* <div className="flex justify-center mb-1">
              <img
                src="/images/swami-logo.png"
                alt="श्री स्वामी समर्थ महाराज"
                className="w-44 h- object-contain"
              />
            </div> */}
            <div className="text-5xl mb-3">🙏</div>

            <h1 className="text-2xl font-bold text-[#702b24]">
              Shree Swami Samarth
            </h1>

            <p className="text-sm text-slate-500 mt-1">
              Datta Mandir, Hinjewadi, Pune
            </p>

            <div className="w-16 h-1 bg-orange-400 rounded-full mx-auto mt-3" />

            <h2 className="text-xl font-semibold text-slate-800 mt-3">
              Welcome Back
            </h2>

            <p className="text-sm text-slate-500 mt-1">
              Sign in to continue
            </p>

          </div>


          
          {/* 
          <div className="flex flex-col items-center mb-6">
            <div className="flex flex-col items-center mb-6">
              <div className="flex flex-col items-center mb-4">
                <img
                  src="/images/swami-logo.png"
                  alt="श्री स्वामी समर्थ महाराज"
                  className="w-36 h-36 object-contain"
                />
              </div>
            </div>
          </div>

          <h1 className="text-2xl font-bold text-[#702b24]">
            Shree Swami Samarth
          </h1>

          <p className="text-sm text-slate-500 mt-2">
            Datta Mandir, Hinjewadi, Pune
          </p>

          <div className="w-16 h-1 bg-orange-400 rounded-full mx-auto mt-5" />

          <h2 className="text-xl font-semibold text-slate-800 mt-6">
            Welcome Back
          </h2>

          <p className="text-sm text-slate-500 mt-1">
            Sign in to continue
          </p>*/}
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Email Address
            </label>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              required
              className="w-full border border-slate-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-orange-300"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Password
            </label>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
              className="w-full border border-slate-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-orange-300"
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg p-3">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#8b3329] hover:bg-[#702b24] text-white font-semibold rounded-xl py-3 transition disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-400 mt-8">
          सेवा हीच साधना 🙏
        </p>
      </div>
    </div>
  )
}

export default Login
