import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { QRCodeSVG } from 'qrcode.react'

function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [donations, setDonations] = useState([])
  const [donationProgramFilter, setDonationProgramFilter] = useState('All')
  const [donationStartDate, setDonationStartDate] = useState('')
  const [donationEndDate, setDonationEndDate] = useState('')
  const [program, setProgram] = useState('Dutta Jayanti')
  const [newProgram, setNewProgram] = useState('Dutta Jayanti')
  const [programs, setPrograms] = useState([])
  const [showProgramForm, setShowProgramForm] = useState(false)
  const [programSaving, setProgramSaving] = useState(false)
  const [newProgramName, setNewProgramName] = useState('')
  const [showProgramManagement, setShowProgramManagement] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [selectedReceipt, setSelectedReceipt] = useState(null)
  const [donorName, setDonorName] = useState('')
  const [mobile, setMobile] = useState('')
  const [amount, setAmount] = useState('')
  const [paymentMode, setPaymentMode] = useState('Cash')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [showUpiQr, setShowUpiQr] = useState(false)

  const upiPaymentLink = `upi://pay?pa=${import.meta.env.VITE_UPI_ID}&pn=${encodeURIComponent(
    import.meta.env.VITE_UPI_NAME
  )}&am=${Number(amount || 0).toFixed(2)}&cu=INR`

  useEffect(() => {
    if (
      paymentMode === 'Online' &&
      donorName.trim() &&
      Number(amount) > 0
    ) {
      setShowUpiQr(true)
    } else {
      setShowUpiQr(false)
    }
  }, [paymentMode, donorName, amount])

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setError(error.message)
      setSession(data?.session ?? null)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession)
      },
    )

    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) loadData()
  }, [session])

  // new program code


  async function loadData() {
    setError('')

    const [donationResult, programResult, programsResult] =
      await Promise.all([
        supabase
          .from('donations')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('programs')
          .select('*')
          .eq('is_active', true)
          .maybeSingle(),

        supabase
          .from('programs')
          .select('*')
          .order('created_at', { ascending: false }),
      ])

    if (donationResult.error) {
      setError(donationResult.error.message)
    } else {
      setDonations(donationResult.data ?? [])
    }

    if (programResult.error) {
      setError(programResult.error.message)
    } else if (programResult.data) {
      setProgram(programResult.data.program_name)
      setNewProgram(programResult.data.program_name)
    } else {
      setError('No active program found. Please activate a program.')
    }

    if (programsResult.error) {
      setError(programsResult.error.message)
    } else {
      setPrograms(programsResult.data ?? [])
    }
  }


  // async function loadData() {
  //   setError('')

  //   const [donationResult, programResult] = await Promise.all([
  //     supabase
  //       .from('donations')
  //       .select('*')
  //       .order('created_at', { ascending: false }),

  //     supabase
  //       .from('programs')
  //       .select('*')
  //       .eq('is_active', true)
  //       .maybeSingle(),
  //   ])

  //   if (donationResult.error) {
  //     setError(donationResult.error.message)
  //   } else {
  //     setDonations(donationResult.data ?? [])
  //   }

  //   if (programResult.error) {
  //     setError(programResult.error.message)
  //   } else if (programResult.data) {
  //     setProgram(programResult.data.program_name)
  //     setNewProgram(programResult.data.program_name)
  //   } else {
  //     setError('No active program found. Please activate a program.')
  //   }
  // }



  // async function loadData() {
  //   setError('')

  //   const [donationResult, settingsResult] = await Promise.all([
  //     supabase.from('donations').select('*').order('created_at', { ascending: false }),
  //     supabase.from('temple_settings').select('*').eq('id', 1).single(),
  //   ])

  //   if (donationResult.error) {
  //     setError(donationResult.error.message)
  //   } else {
  //     setDonations(donationResult.data ?? [])
  //   }

  //   if (settingsResult.error) {
  //     setError(settingsResult.error.message)
  //   } else {
  //     setProgram(settingsResult.data.active_program_name)
  //     setNewProgram(settingsResult.data.active_program_name)
  //   }
  // }

  // *********************amountin word function*********************

  function amountInWords(value) {
    const number = Math.floor(Number(value))
    if (!Number.isFinite(number) || number < 0) return ''

    const ones = [
      '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six',
      'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
      'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
      'Seventeen', 'Eighteen', 'Nineteen',
    ]

    const tens = [
      '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty',
      'Sixty', 'Seventy', 'Eighty', 'Ninety',
    ]

    function underThousand(n) {
      let result = ''

      if (n >= 100) {
        result += ones[Math.floor(n / 100)] + ' Hundred '
        n %= 100
      }

      if (n >= 20) {
        result += tens[Math.floor(n / 10)] + ' '
        n %= 10
      }

      if (n > 0) result += ones[n] + ' '
      return result
    }

    if (number === 0) return 'Zero Rupees Only'

    let n = number
    const parts = []

    const crore = Math.floor(n / 10000000)
    if (crore) {
      parts.push(underThousand(crore) + 'Crore')
      n %= 10000000
    }

    const lakh = Math.floor(n / 100000)
    if (lakh) {
      parts.push(underThousand(lakh) + 'Lakh')
      n %= 100000
    }

    const thousand = Math.floor(n / 1000)
    if (thousand) {
      parts.push(underThousand(thousand) + 'Thousand')
      n %= 1000
    }

    if (n) parts.push(underThousand(n).trim())

    return parts.join(' ').trim() + ' Rupees Only'
  }


  async function login(e) {
    e.preventDefault()
    setError('')

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) setError(error.message)
  }

  async function logout() {
    await supabase.auth.signOut()
    setDonations([])
  }

  // save program feature


  async function saveProgram(e) {
    e.preventDefault()

    const programName = newProgram.trim()

    if (!programName) return

    setError('')
    setMessage('')

    // Check whether this program already exists
    let { data: existingProgram, error } = await supabase
      .from('programs')
      .select('*')
      .eq('program_name', programName)
      .maybeSingle()

    if (error) {
      setError(error.message)
      return
    }

    // Create the program if it does not exist
    if (!existingProgram) {
      const result = await supabase
        .from('programs')
        .insert({ program_name: programName })
        .select()
        .single()

      if (result.error) {
        setError(result.error.message)
        return
      }

      existingProgram = result.data
    }

    // Deactivate the currently active program
    const deactivateResult = await supabase
      .from('programs')
      .update({ is_active: false })
      .eq('is_active', true)

    if (deactivateResult.error) {
      setError(deactivateResult.error.message)
      return
    }

    // Activate the selected program
    const activateResult = await supabase
      .from('programs')
      .update({ is_active: true })
      .eq('id', existingProgram.id)

    if (activateResult.error) {
      setError(activateResult.error.message)
      return
    }

    setProgram(programName)
    setNewProgram(programName)
    setMessage('Active program updated successfully.')

    await loadData()
  }


  async function createProgram(e) {
    e.preventDefault()

    const programName = newProgramName.trim()

    if (!programName) {
      setError('Please enter a program name.')
      return
    }

    setProgramSaving(true)
    setError('')
    setMessage('')

    // Check whether the program already exists
    const { data: existingProgram, error: checkError } =
      await supabase
        .from('programs')
        .select('id')
        .ilike('program_name', programName)
        .maybeSingle()

    if (checkError) {
      setError(checkError.message)
      setProgramSaving(false)
      return
    }

    if (existingProgram) {
      setError('This program already exists.')
      setProgramSaving(false)
      return
    }

    // Create the new program as inactive
    const { error: insertError } = await supabase
      .from('programs')
      .insert({
        program_name: programName,
        is_active: false,
      })

    if (insertError) {
      setError(insertError.message)
      setProgramSaving(false)
      return
    }

    setNewProgramName('')
    setShowProgramForm(false)
    setMessage('New program created successfully.')

    await loadData()

    setProgramSaving(false)
  }



  async function activateProgram(programId) {
    setProgramSaving(true)
    setError('')
    setMessage('')

    const { error } = await supabase.rpc('activate_program', {
      p_program_id: programId,
    })

    if (error) {
      setError(error.message)
      setProgramSaving(false)
      return
    }

    await loadData()

    setMessage('Program activated successfully.')
    setProgramSaving(false)
  }



  // async function saveProgram(e) {
  //   e.preventDefault()
  //   if (!newProgram.trim()) return

  //   const { error } = await supabase
  //     .from('temple_settings')
  //     .update({
  //       active_program_name: newProgram.trim(),
  //       updated_at: new Date().toISOString(),
  //     })
  //     .eq('id', 1)

  //   if (error) {
  //     setError(error.message)
  //   } else {
  //     setProgram(newProgram.trim())
  //     setMessage('Active program updated successfully.')
  //     setTimeout(() => setMessage(''), 3000)
  //   }
  // }


  async function addDonation(e, onlineStatus = null) {
    e?.preventDefault()

    if (!donorName.trim() || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
      setError('Please enter donor name and a valid donation amount.')
      return
    }

    setSaving(true)
    setError('')
    setMessage('')

    const paymentStatus =
      onlineStatus || (paymentMode === 'Cash' ? 'success' : 'pending')

    const { data, error } = await supabase
      .from('donations')
      .insert({
        donor_name: donorName.trim(),
        mobile: mobile.trim() || null,
        amount: Number(amount),
        payment_mode: paymentMode,
        program_name: program,
        payment_status: paymentStatus,
      })
      .select()
      .single()

    setSaving(false)

    if (error) {
      setError(error.message)
      return
    }

    setDonorName('')
    setMobile('')
    setAmount('')
    setPaymentMode('Cash')
    setShowForm(false)
    setShowUpiQr(false)

    await loadData()

    if (paymentStatus === 'success') {
      setSelectedReceipt(data)
      setMessage('Payment verified and donation saved successfully.')
    } else if (paymentStatus === 'failed') {
      setSelectedReceipt(null)
      setMessage('Donation recorded as failed. It is excluded from collection totals.')
    } else {
      setSelectedReceipt(null)
      setMessage('Donation saved as pending.')
    }
  }


  // async function addDonation(e) {
  //   e.preventDefault()
  //   setSaving(true)
  //   setError('')
  //   setMessage('')


  //   const { data, error } = await supabase
  //     .from('donations')
  //     .insert({
  //       donor_name: donorName.trim(),
  //       mobile: mobile.trim() || null,
  //       amount: Number(amount),
  //       payment_mode: paymentMode,
  //       program_name: program,
  //       payment_status: paymentMode === 'Cash' ? 'success' : 'pending',
  //     })
  //     .select()
  //     .single()

  //   setSaving(false)

  //   if (error) {
  //     setError(error.message)
  //     return
  //   }

  //   setDonorName('')
  //   setMobile('')
  //   setAmount('')
  //   setPaymentMode('Cash')
  //   setShowForm(false)

  //   await loadData()
  //   setSelectedReceipt(data)
  //   setMessage('Donation saved successfully. Receipt generated.')


  // const { error } = await supabase.from('donations').insert({
  //   donor_name: donorName.trim(),
  //   mobile: mobile.trim() || null,
  //   amount: Number(amount),
  //   payment_mode: paymentMode,
  //   program_name: program,
  //   payment_status: paymentMode === 'Cash' ? 'success' : 'pending',
  // })

  // setSaving(false)

  // if (error) {
  //   setError(error.message)
  //   return
  // }

  // setDonorName('')
  // setMobile('')
  // setAmount('')
  // setPaymentMode('Cash')
  // setShowForm(false)
  // setMessage('Donation saved successfully.')
  // await loadData()

  const activeProgramDonations = donations.filter(
    (d) => d.program_name === program,
  )

  const successfulDonations = activeProgramDonations.filter(
    (d) => d.payment_status === 'success',
  )


  function getProgramCollection(programName) {
    const programDonations = donations.filter(
      (d) =>
        d.program_name === programName &&
        d.payment_status === 'success',
    )

    const cash = programDonations
      .filter((d) => d.payment_mode === 'Cash')
      .reduce((total, d) => total + Number(d.amount), 0)

    const online = programDonations
      .filter((d) => d.payment_mode === 'Online')
      .reduce((total, d) => total + Number(d.amount), 0)

    return {
      cash,
      online,
      total: cash + online,
    }
  }



  // const successfulDonations = donations.filter(
  //   (d) => d.payment_status === 'success',
  // )

  const cashDonations = successfulDonations.filter(
    (d) => d.payment_mode === 'Cash',
  )

  const onlineDonations = successfulDonations.filter(
    (d) => d.payment_mode === 'Online',
  )

  const cashTotal = cashDonations.reduce((sum, d) => sum + Number(d.amount), 0)
  const onlineTotal = onlineDonations.reduce((sum, d) => sum + Number(d.amount), 0)
  const total = cashTotal + onlineTotal

  if (loading) {
    return <div className="min-h-screen grid place-items-center">Loading...</div>
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-orange-50 flex items-center justify-center p-4">
        <form onSubmit={login} className="bg-white p-7 rounded-2xl shadow-lg w-full max-w-md">
          <p className="text-orange-700 text-center">|| श्री स्वामी समर्थ ||</p>
          <h1 className="text-2xl font-bold text-center mt-3">
            Temple Admin Login
          </h1>
          <p className="text-center text-slate-500 text-sm mt-2 mb-6">
            Shree Swami Samarth Dutta Mandir, Hinjewadi
          </p>

          <label className="block text-sm font-medium mb-2">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full border rounded-lg p-3 mb-4"
            required
          />

          <label className="block text-sm font-medium mb-2">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border rounded-lg p-3 mb-5"
            required
          />

          {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

          <button className="w-full bg-orange-700 text-white p-3 rounded-lg font-semibold">
            Sign In
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-orange-700 text-white px-5 py-5 shadow-md">
        <div className="max-w-7xl mx-auto flex justify-between items-center gap-3">
          <div>
            <p className="text-orange-100 text-sm">|| श्री स्वामी समर्थ ||</p>
            <h1 className="text-xl md:text-2xl font-bold mt-1">
              Shree Swami Samarth Dutta Mandir
            </h1>
            <p className="text-orange-100 text-sm mt-1">Hinjewadi, Pune</p>
          </div>
          <button onClick={logout} className="border border-white/60 rounded-lg px-3 py-2 text-sm">
            Logout
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-7">
          <div>
            <h2 className="text-2xl font-bold">Donation Dashboard</h2>
            <p className="text-slate-500 text-sm mt-1">
              Manage temple donations and collections
            </p>
          </div>
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-orange-600 hover:bg-orange-700 text-white px-5 py-3 rounded-xl font-semibold"
          >
            + Add Donation
          </button>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 p-3 rounded-lg mb-4">{error}</div>
        )}
        {message && (
          <div className="bg-green-50 text-green-700 p-3 rounded-lg mb-4">{message}</div>
        )}



        <section className="bg-white border rounded-2xl p-5 mb-6 shadow-sm">

          {/* Current Active Program */}
          <div className="mb-4">
            <p className="text-sm text-slate-500 font-medium">
              CURRENT ACTIVE PROGRAM
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
              <div>
                <h2 className="text-xl font-bold text-slate-800">
                  {program}
                </h2>
                <p className="text-sm text-green-700 mt-1">
                  New donations will be recorded under this program.
                </p>
              </div>

              <span className="bg-green-100 text-green-700 px-4 py-2 rounded-full text-sm font-semibold w-fit">
                Active
              </span>
            </div>
          </div>

          <div className="border-t pt-3">

            {/* Collapsible Header */}
            <button
              type="button"
              onClick={() => setShowProgramManagement(!showProgramManagement)}
              className="w-full flex items-center justify-between py-2 text-left"
            >
              <div>
                <h3 className="font-bold text-slate-800">
                  Program Management
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Create or activate temple programs ({programs.length})
                </p>
              </div>

              <span className="text-xl text-slate-500">
                {showProgramManagement ? '▲' : '▼'}
              </span>
            </button>

            {/* Expandable Content */}
            {showProgramManagement && (
              <div className="mt-4 border-t pt-4">

                <div className="flex justify-end mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProgramForm(!showProgramForm)
                      setError('')
                    }}
                    className="bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg font-semibold text-sm"
                  >
                    {showProgramForm ? 'Cancel' : '+ Create New Program'}
                  </button>
                </div>

                {/* Create Program Form */}
                {showProgramForm && (
                  <form
                    onSubmit={createProgram}
                    className="bg-orange-50 border border-orange-200 rounded-xl p-4 mb-4"
                  >
                    <label className="block text-sm font-semibold text-slate-700 mb-2">
                      New Program Name
                    </label>

                    <input
                      value={newProgramName}
                      onChange={(e) => setNewProgramName(e.target.value)}
                      placeholder="Example: Swami Prakat Din 2027"
                      className="w-full border rounded-lg px-4 py-3 mb-3"
                      required
                    />

                    <button
                      type="submit"
                      disabled={programSaving}
                      className="bg-green-700 disabled:opacity-50 text-white px-5 py-3 rounded-lg font-semibold"
                    >
                      {programSaving ? 'Creating...' : 'Save Program'}
                    </button>
                  </form>
                )}

                {/* Existing Programs */}
                <h4 className="font-semibold text-slate-700 mb-3">
                  All Programs
                </h4>

                <div className="space-y-3">
                  {programs.map((item) => (
                    <div
                      key={item.id}
                      className="border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      {/* <div>
                        <p className="font-semibold text-slate-800">
                          {item.program_name}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Created: {new Date(item.created_at).toLocaleDateString('en-IN')}
                        </p>
                      </div> */}


                      <div className="flex-1">
                        <p className="font-semibold text-slate-800">
                          {item.program_name}
                        </p>

                        <p className="text-xs text-slate-400 mt-1">
                          Created: {new Date(item.created_at).toLocaleDateString('en-IN')}
                        </p>

                        {(() => {
                          const collection = getProgramCollection(item.program_name)

                          return (
                            <div className="mt-3 grid grid-cols-3 gap-2">
                              <div>
                                <p className="text-xs text-slate-500">Cash</p>
                                <p className="font-semibold text-slate-800">
                                  ₹{collection.cash.toLocaleString('en-IN')}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-slate-500">Online</p>
                                <p className="font-semibold text-slate-800">
                                  ₹{collection.online.toLocaleString('en-IN')}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-slate-500">Total</p>
                                <p className="font-bold text-green-700">
                                  ₹{collection.total.toLocaleString('en-IN')}
                                </p>
                              </div>
                            </div>
                          )
                        })()}
                      </div>


                      {item.is_active ? (
                        <span className="bg-green-100 text-green-700 px-3 py-2 rounded-lg text-sm font-semibold w-fit">
                          Active
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={programSaving}
                          onClick={() => activateProgram(item.id)}
                          className="border border-orange-600 text-orange-700 hover:bg-orange-50 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-semibold w-fit"
                        >
                          Activate
                        </button>
                      )}
                    </div>
                  ))}

                  {programs.length === 0 && (
                    <p className="text-sm text-slate-500">
                      No programs found.
                    </p>
                  )}
                </div>

              </div>
            )}
          </div>
        </section>



        {/* <section className="bg-white border rounded-2xl p-5 mb-6 shadow-sm">
          <form onSubmit={saveProgram}>
            <label className="block text-sm font-semibold text-slate-600 mb-2">
              Active Program
            </label>
            <div className="flex flex-col sm:flex-row gap-3 max-w-xl">
              <input
                value={newProgram}
                onChange={(e) => setNewProgram(e.target.value)}
                className="flex-1 border rounded-lg px-4 py-3"
                required
              />
              <button className="bg-slate-800 text-white px-5 py-3 rounded-lg">
                Update Program
              </button>
            </div>
            <p className="text-xs text-slate-400 mt-2">
              Current program: {program}. Previous donations keep their original program.
            </p>
          </form>
        </section> */}

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-7">
          {[
            { title: 'Cash Collection', value: cashTotal, count: cashDonations.length, color: 'text-green-700' },
            { title: 'Online Collection', value: onlineTotal, count: onlineDonations.length, color: 'text-blue-700' },
            { title: 'Total Collection', value: total, count: successfulDonations.length, color: 'text-orange-700' },
          ].map((item) => (
            <div key={item.title} className="bg-white p-5 rounded-2xl border shadow-sm">
              <p className="text-slate-500 text-sm">{item.title}</p>
              <h3 className={`text-3xl font-bold mt-3 ${item.color}`}>
                ₹{item.value.toLocaleString('en-IN')}
              </h3>
              <p className="text-sm text-slate-400 mt-2">{item.count} donations</p>
            </div>
          ))}
        </section>

        {showForm && (
          <section className="bg-white border rounded-2xl p-5 mb-7 shadow-sm">
            <h3 className="text-lg font-bold mb-5">Add New Donation</h3>
            <form onSubmit={addDonation} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm mb-2">Donor Name</label>
                <input value={donorName} onChange={(e) => setDonorName(e.target.value)}
                  className="w-full border rounded-lg px-4 py-3" required />
              </div>
              <div>
                <label className="block text-sm mb-2">Mobile (Optional)</label>
                <input value={mobile} onChange={(e) => setMobile(e.target.value)}
                  className="w-full border rounded-lg px-4 py-3" />
              </div>
              <div>
                <label className="block text-sm mb-2">Donation Amount (₹)</label>
                <input type="number" min="1" step="0.01" value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full border rounded-lg px-4 py-3" required />
              </div>
              <div>
                <label className="block text-sm mb-2">Payment Mode</label>
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}
                  className="w-full border rounded-lg px-4 py-3 bg-white">
                  <option>Cash</option>
                  <option>Online</option>
                </select>
              </div>

              {/* {paymentMode === 'Online' && (
                <div className="md:col-span-2 bg-amber-50 border border-amber-200 rounded-lg p-4">
                  <p className="text-sm text-amber-800 mb-4">
                    Online entries will remain Pending until payment is verified.
                    They will not be included in collection totals yet.
                  </p>

                  {Number(amount) > 0 && (
                    <div className="bg-white rounded-lg p-5 text-center">
                      <h3 className="font-semibold text-gray-800 mb-2">
                        Scan to Donate
                      </h3>

                      <p className="text-2xl font-bold text-green-700 mb-4">
                        ₹{Number(amount).toFixed(2)}
                      </p>

                      <div className="flex justify-center mb-3">
                        <QRCodeSVG
                          value={upiPaymentLink}
                          size={220}
                          level="H"
                        />
                      </div>

                      <p className="text-sm text-gray-600">
                        UPI ID: {import.meta.env.VITE_UPI_ID}
                      </p>

                      <p className="text-xs text-gray-500 mt-2">
                        After payment, please ask the volunteer to verify the transaction.
                      </p>
                    </div>
                  )}
                </div>
              )} */}


              {/* {paymentMode === 'Online' && (
                <p className="md:col-span-2 text-sm text-amber-700 bg-amber-50 p-3 rounded-lg">
                  Online entries will remain Pending until payment is verified. They will not be included in collection totals yet.
                </p>
              )} */}
              <div className="flex items-end gap-3">
                <button disabled={saving} className="bg-green-700 disabled:opacity-50 text-white px-5 py-3 rounded-lg font-semibold">
                  {saving ? 'Saving...' : 'Save Donation'}
                </button>
                <button type="button" onClick={() => setShowForm(false)}
                  className="border px-5 py-3 rounded-lg">Cancel</button>
              </div>
            </form>
          </section>
        )}

        <section className="bg-white rounded-2xl border shadow-sm overflow-hidden">
          <div className="p-5 border-b">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-800">
                Recent Donations
              </h2>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <select
                  value={donationProgramFilter}
                  onChange={(e) => setDonationProgramFilter(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  <option value="All">All Programs</option>

                  {programs.map((item) => (
                    <option key={item.id} value={item.program_name}>
                      {item.program_name}
                    </option>
                  ))}
                </select>

                <input
                  type="date"
                  value={donationStartDate}
                  onChange={(e) => setDonationStartDate(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  title="Start Date"
                />

                <input
                  type="date"
                  value={donationEndDate}
                  onChange={(e) => setDonationEndDate(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  title="End Date"
                />
              </div>
            </div>

            <p className="text-sm text-slate-400 mt-1">
              Donations saved in Supabase
            </p>
          </div>

          {donations.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <p className="text-4xl mb-3">🙏</p>
              No donations recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="p-4">Receipt No.</th>
                    <th className="p-4">Donor Name</th>
                    <th className="p-4">Program</th>
                    <th className="p-4">Payment</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Amount</th>
                    <th className="p-4 text-center">Receipt</th>
                  </tr>
                </thead>
                <tbody>

                  {donations
                    .filter((donation) => {
                      const donationDate = new Date(donation.created_at)
                        .toLocaleDateString('en-CA', {
                          timeZone: 'Asia/Kolkata',
                        })

                      const matchesProgram =
                        donationProgramFilter === 'All' ||
                        donation.program_name === donationProgramFilter

                      const matchesStartDate =
                        !donationStartDate || donationDate >= donationStartDate

                      const matchesEndDate =
                        !donationEndDate || donationDate <= donationEndDate

                      return matchesProgram && matchesStartDate && matchesEndDate
                    })
                    .map((d) => (
                      < tr key = { d.id } className = "border-t" >
                        <td className="p-4 font-medium">{d.receipt_number}</td>
                        <td className="p-4">{d.donor_name}</td>
                        <td className="p-4">{d.program_name}</td>
                        <td className="p-4">{d.payment_mode}</td>
                        <td className="p-4">{d.payment_status}</td>
                        <td className="p-4 text-right font-semibold">
                          ₹{Number(d.amount).toLocaleString('en-IN')}
                        </td>

                        <td className="p-4 text-center">
                          <button
                            onClick={() => setSelectedReceipt(d)}
                            className="text-orange-700 font-semibold hover:underline"
                          >
                            View / Print
                          </button>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
            </div>
          )}
      </section>

      {/* Receipt Modal */}


      {showUpiQr && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl text-center">
            <h2 className="text-xl font-bold text-gray-800 mb-2">
              UPI Payment
            </h2>

            <p className="text-gray-600 mb-1">
              Shree Swami Samarth Dutta Mandir
            </p>

            <p className="text-2xl font-bold text-green-700 mb-4">
              ₹{Number(amount).toFixed(2)}
            </p>

            <div className="flex justify-center mb-4">
              <QRCodeSVG
                value={upiPaymentLink}
                size={220}
                level="H"
              />
            </div>

            <p className="text-sm text-gray-600 mb-2">
              UPI ID: {import.meta.env.VITE_UPI_ID}
            </p>

            <p className="text-sm text-orange-700 font-medium mb-5">
              Please check the actual payment in your UPI or bank app before confirming.
            </p>

            {error && (
              <p className="text-red-600 text-sm mb-3">{error}</p>
            )}

            <div className="flex flex-col gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => addDonation(null, 'success')}
                className="w-full bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white py-3 rounded-lg font-semibold"
              >
                {saving ? 'Saving...' : 'Payment Received'}
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => addDonation(null, 'failed')}
                className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white py-3 rounded-lg font-semibold"
              >
                {saving ? 'Saving...' : 'Payment Failed'}
              </button>
            </div>
          </div>
        </div>
      )}


      {selectedReceipt && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-xl w-full max-w-md p-5 shadow-xl my-auto">

            <div
              id="receipt-print"
              className="receipt-paper text-slate-900"
            >

              <div className="text-center border-b-2 border-dashed border-slate-400 pb-4">
                <p className="text-orange-700 text-lg font-bold">
                  || श्री स्वामी समर्थ ||
                </p>

                <h2 className="text-xl font-bold mt-2">
                  Shree Swami Samarth Dutta Mandir
                </h2>

                <p className="text-sm">Hinjewadi, Pune</p>

                <h3 className="text-lg font-bold mt-4">
                  DONATION RECEIPT
                </h3>

                <p className="text-sm">{selectedReceipt.program_name}</p>
              </div>


              <div className="py-4 space-y-3 text-sm">

                <div className="flex justify-between items-center">
                  <span className="font-medium text-slate-600">Receipt No.</span>
                  <span className="font-bold">{selectedReceipt.receipt_number}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="font-medium text-slate-600">Date & Time</span>
                  <span className="font-medium text-right">
                    {new Date(selectedReceipt.created_at).toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="border-t border-dashed border-slate-300 pt-3 space-y-3">

                  <div className="flex justify-between items-center">
                    <span className="font-medium text-slate-600">Donor Name</span>
                    <span className="font-semibold">{selectedReceipt.donor_name}</span>
                  </div>

                  {selectedReceipt.mobile && (
                    <div className="flex justify-between items-center">
                      <span className="font-medium text-slate-600">Mobile</span>
                      <span>{selectedReceipt.mobile}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-center">
                    <span className="font-medium text-slate-600">Payment Mode</span>
                    <span className="font-semibold">{selectedReceipt.payment_mode}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="font-medium text-slate-600">Payment Status</span>
                    <span className="font-bold">
                      {selectedReceipt.payment_status.toUpperCase()}
                    </span>
                  </div>

                </div>
              </div>


              {/* <div className="py-4 space-y-3 text-sm">
                  <p>Receipt No.: {selectedReceipt.receipt_number}</p>

                  <p>
                    Date & Time:{" "}
                    {new Date(selectedReceipt.created_at).toLocaleString('en-IN')}
                  </p>

                  <p>Donor Name: {selectedReceipt.donor_name}</p>

                  {selectedReceipt.mobile && (
                    <p>Mobile: {selectedReceipt.mobile}</p>
                  )}

                  <p>Payment Mode: {selectedReceipt.payment_mode}</p>

                  <p>
                    Payment Status: {selectedReceipt.payment_status.toUpperCase()}
                  </p>
                </div> */}

              {/* <div className="border-y-2 border-dashed border-slate-400 py-4">
                  <p className="font-bold text-lg">
                    Donation Amount: ₹
                    {Number(selectedReceipt.amount).toLocaleString('en-IN')}
                  </p>

                  <p className="text-sm mt-2">
                    Amount in words: {amountInWords(selectedReceipt.amount)}
                  </p>
                </div> */}

              <div className="border-y-2 border-dashed border-slate-400 py-4 text-center">
                <p className="font-bold text-lg text-center">
                  Donation Amount
                </p>

                <p className="font-bold text-2xl text-center">
                  ₹{Number(selectedReceipt.amount).toLocaleString('en-IN')}
                </p>

                <p className="text-sm mt-2 text-center">
                  Amount in words: {amountInWords(selectedReceipt.amount)}
                </p>
              </div>

              <div className="text-center pt-5">
                <p>Thank you for your contribution!</p>
                <p className="font-bold mt-2">🙏 जय स्वामी समर्थ 🙏</p>
                <p className="mt-6">Authorized Signature</p>
              </div>

            </div>

            <div className="no-print flex gap-3 mt-5">
              <button
                onClick={() => window.print()}
                className="flex-1 bg-orange-700 text-white rounded-lg py-3 font-semibold"
              >
                Print Receipt
              </button>

              <button
                onClick={() => setSelectedReceipt(null)}
                className="border rounded-lg px-5 py-3"
              >
                Close
              </button>
            </div>

          </div>
        </div>
      )}

    </main>
    </div >
  )
}

export default App









// import { useState } from 'react'

// function App() {
//   const [program, setProgram] = useState('Dutta Jayanti')
//   const [showForm, setShowForm] = useState(false)
//   const [donorName, setDonorName] = useState('')
//   const [amount, setAmount] = useState('')
//   const [paymentMode, setPaymentMode] = useState('Cash')
//   const [donations, setDonations] = useState([])

//   const cashTotal = donations
//     .filter((d) => d.mode === 'Cash')
//     .reduce((sum, d) => sum + d.amount, 0)

//   const onlineTotal = donations
//     .filter((d) => d.mode === 'Online')
//     .reduce((sum, d) => sum + d.amount, 0)

//   const total = cashTotal + onlineTotal

//   function addDonation(e) {
//     e.preventDefault()

//     if (!donorName.trim() || Number(amount) <= 0) {
//       alert('Please enter a donor name and valid amount.')
//       return
//     }

//     const donation = {
//       id: Date.now(),
//       receipt: `SS${String(donations.length + 1).padStart(5, '0')}`,
//       name: donorName.trim(),
//       amount: Number(amount),
//       mode: paymentMode,
//       program,
//       date: new Date().toLocaleString('en-IN'),
//     }

//     setDonations((previous) => [donation, ...previous])
//     setDonorName('')
//     setAmount('')
//     setPaymentMode('Cash')
//     setShowForm(false)
//   }

//   return (
//     <div className="min-h-screen bg-slate-50 text-slate-800">
//       <header className="bg-orange-700 text-white px-5 py-5 shadow-md">
//         <div className="max-w-7xl mx-auto">
//           <p className="text-orange-100 text-sm">|| श्री स्वामी समर्थ ||</p>
//           <h1 className="text-xl md:text-2xl font-bold mt-1">
//             Shree Swami Samarth Dutta Mandir
//           </h1>
//           <p className="text-orange-100 text-sm mt-1">Hinjewadi, Pune</p>
//         </div>
//       </header>

//       <main className="max-w-7xl mx-auto p-4 md:p-8">
//         <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-7">
//           <div>
//             <h2 className="text-2xl font-bold">Donation Dashboard</h2>
//             <p className="text-slate-500 text-sm mt-1">
//               Manage temple donations and collections
//             </p>
//           </div>
//           <button
//             onClick={() => setShowForm(!showForm)}
//             className="bg-orange-600 hover:bg-orange-700 text-white px-5 py-3 rounded-xl font-semibold"
//           >
//             + Add Donation
//           </button>
//         </div>

//         <section className="bg-white border rounded-2xl p-5 mb-6 shadow-sm">
//           <label className="block text-sm font-semibold text-slate-600 mb-2">
//             Active Program
//           </label>
//           <input
//             value={program}
//             onChange={(e) => setProgram(e.target.value)}
//             className="w-full md:max-w-md border rounded-lg px-4 py-3 outline-orange-500"
//             placeholder="Enter program name"
//           />
//           <p className="text-xs text-slate-400 mt-2">
//             Example: Dutta Jayanti, Guru Purnima, Ganesh Utsav
//           </p>
//         </section>

//         <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-7">
//           <div className="bg-white p-5 rounded-2xl border shadow-sm">
//             <p className="text-slate-500 text-sm">Cash Collection</p>
//             <h3 className="text-3xl font-bold mt-3 text-green-700">
//               ₹{cashTotal.toLocaleString('en-IN')}
//             </h3>
//             <p className="text-sm text-slate-400 mt-2">
//               {donations.filter((d) => d.mode === 'Cash').length} donations
//             </p>
//           </div>

//           <div className="bg-white p-5 rounded-2xl border shadow-sm">
//             <p className="text-slate-500 text-sm">Online Collection</p>
//             <h3 className="text-3xl font-bold mt-3 text-blue-700">
//               ₹{onlineTotal.toLocaleString('en-IN')}
//             </h3>
//             <p className="text-sm text-slate-400 mt-2">
//               {donations.filter((d) => d.mode === 'Online').length} donations
//             </p>
//           </div>

//           <div className="bg-white p-5 rounded-2xl border shadow-sm sm:col-span-2 lg:col-span-1">
//             <p className="text-slate-500 text-sm">Total Collection</p>
//             <h3 className="text-3xl font-bold mt-3 text-orange-700">
//               ₹{total.toLocaleString('en-IN')}
//             </h3>
//             <p className="text-sm text-slate-400 mt-2">
//               {donations.length} total donations
//             </p>
//           </div>
//         </section>

//         {showForm && (
//           <section className="bg-white border rounded-2xl p-5 md:p-6 mb-7 shadow-sm">
//             <h3 className="text-lg font-bold mb-5">Add New Donation</h3>
//             <form onSubmit={addDonation} className="grid grid-cols-1 md:grid-cols-2 gap-4">
//               <div>
//                 <label className="block text-sm font-medium mb-2">Donor Name</label>
//                 <input
//                   value={donorName}
//                   onChange={(e) => setDonorName(e.target.value)}
//                   className="w-full border rounded-lg px-4 py-3"
//                   placeholder="Enter donor name"
//                   required
//                 />
//               </div>

//               <div>
//                 <label className="block text-sm font-medium mb-2">Donation Amount (₹)</label>
//                 <input
//                   type="number"
//                   min="1"
//                   step="1"
//                   value={amount}
//                   onChange={(e) => setAmount(e.target.value)}
//                   className="w-full border rounded-lg px-4 py-3"
//                   placeholder="Enter amount"
//                   required
//                 />
//               </div>

//               <div>
//                 <label className="block text-sm font-medium mb-2">Payment Mode</label>
//                 <select
//                   value={paymentMode}
//                   onChange={(e) => setPaymentMode(e.target.value)}
//                   className="w-full border rounded-lg px-4 py-3 bg-white"
//                 >
//                   <option>Cash</option>
//                   <option>Online</option>
//                 </select>
//               </div>

//               <div className="flex items-end gap-3">
//                 <button
//                   type="submit"
//                   className="bg-green-700 text-white px-5 py-3 rounded-lg font-semibold"
//                 >
//                   Save Donation
//                 </button>
//                 <button
//                   type="button"
//                   onClick={() => setShowForm(false)}
//                   className="border px-5 py-3 rounded-lg"
//                 >
//                   Cancel
//                 </button>
//               </div>
//             </form>
//           </section>
//         )}

//         <section className="bg-white rounded-2xl border shadow-sm overflow-hidden">
//           <div className="p-5 border-b">
//             <h3 className="font-bold text-lg">Recent Donations</h3>
//             <p className="text-sm text-slate-400 mt-1">Latest donation entries</p>
//           </div>

//           {donations.length === 0 ? (
//             <div className="text-center py-12 text-slate-400">
//               <p className="text-4xl mb-3">🙏</p>
//               <p>No donations recorded yet.</p>
//               <p className="text-sm mt-1">Click Add Donation to get started.</p>
//             </div>
//           ) : (
//             <div className="overflow-x-auto">
//               <table className="w-full text-sm text-left">
//                 <thead className="bg-slate-50 text-slate-500">
//                   <tr>
//                     <th className="p-4">Receipt No.</th>
//                     <th className="p-4">Donor Name</th>
//                     <th className="p-4">Program</th>
//                     <th className="p-4">Payment</th>
//                     <th className="p-4 text-right">Amount</th>
//                   </tr>
//                 </thead>
//                 <tbody>
//                   {donations.map((donation) => (
//                     <tr key={donation.id} className="border-t">
//                       <td className="p-4 font-medium">{donation.receipt}</td>
//                       <td className="p-4">{donation.name}</td>
//                       <td className="p-4">{donation.program}</td>
//                       <td className="p-4">{donation.mode}</td>
//                       <td className="p-4 text-right font-semibold">
//                         ₹{donation.amount.toLocaleString('en-IN')}
//                       </td>
//                     </tr>
//                   ))}
//                 </tbody>
//               </table>
//             </div>
//           )}
//         </section>

//         <footer className="text-center text-slate-400 text-xs py-8">
//           || श्री स्वामी समर्थ || · Shree Swami Samarth Dutta Mandir
//         </footer>
//       </main>
//     </div>
//   )
// }

// export default App
