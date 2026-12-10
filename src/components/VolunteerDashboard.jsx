import { useEffect, useState, useRef } from 'react'
import { supabase } from '../supabase'
import { QRCodeSVG } from 'qrcode.react'
import PrinterReceipt from './PrinterReceipt'
import { toPng } from 'html-to-image'



function VolunteerDashboard({ onLogout }) {

    const [program, setProgram] = useState('')
    const [donations, setDonations] = useState([])

    const [donorName, setDonorName] = useState('')
    const [mobile, setMobile] = useState('')
    const [amount, setAmount] = useState('')
    const [paymentMode, setPaymentMode] = useState('Cash')

    const [donationSearch, setDonationSearch] = useState('')
    const [donationProgramFilter, setDonationProgramFilter] = useState('All')
    const [donationPaymentFilter, setDonationPaymentFilter] = useState('All')
    const [donationStatusFilter, setDonationStatusFilter] = useState('All')
    const [donationStartDate, setDonationStartDate] = useState('')
    const [donationEndDate, setDonationEndDate] = useState('')
    const [donationCurrentPage, setDonationCurrentPage] = useState(1)

    const donationsPerPage = 10

    const [showForm, setShowForm] = useState(false)
    const [showUpiQr, setShowUpiQr] = useState(false)
    const [selectedReceipt, setSelectedReceipt] = useState(null)
    const printerReceiptRef = useRef(null)
    const shouldReopenDonationRef = useRef(false)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [message, setMessage] = useState('')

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
        function handleReturnFromRawBT() {
            if (
                document.visibilityState === 'visible' &&
                shouldReopenDonationRef.current
            ) {
                shouldReopenDonationRef.current = false
                setSelectedReceipt(null)
                setShowForm(true)
            }
        }

        document.addEventListener('visibilitychange', handleReturnFromRawBT)
        window.addEventListener('focus', handleReturnFromRawBT)
        window.addEventListener('pageshow', handleReturnFromRawBT)

        return () => {
            document.removeEventListener('visibilitychange', handleReturnFromRawBT)
            window.removeEventListener('focus', handleReturnFromRawBT)
            window.removeEventListener('pageshow', handleReturnFromRawBT)
        }
    }, [])
    // test print

    async function printReceiptImage() {
        try {
            if (!printerReceiptRef.current) {
                alert('Printer receipt is not available.')
                return
            }

            const imageData = await toPng(printerReceiptRef.current, {
                pixelRatio: 2,
                backgroundColor: '#ffffff',
            })

            const rawbtUrl = 'rawbt:' + imageData

            shouldReopenDonationRef.current = true
            window.location.href = rawbtUrl

        } catch (error) {
            console.error('Receipt printing error:', error)
            alert('Unable to generate receipt image.')
        }
    }


    async function loadData() {
        setError('')

        const [programResult, donationResult, deletedProgramsResult] =
            await Promise.all([
                supabase
                    .from('programs')
                    .select('program_name')
                    .eq('is_active', true)
                    .eq('is_deleted', false)
                    .maybeSingle(),

                supabase
                    .from('donations')
                    .select('*')
                    .order('created_at', { ascending: false }),

                supabase
                    .from('programs')
                    .select('program_name')
                    .eq('is_deleted', true),
            ])

        if (programResult.error) {
            setError(programResult.error.message)
        } else if (programResult.data) {
            setProgram(programResult.data.program_name)
        } else {
            setError('No active program found. Please contact the administrator.')
        }

        if (donationResult.error) {
            setError(donationResult.error.message)
        } else if (deletedProgramsResult.error) {
            setError(deletedProgramsResult.error.message)
        } else {
            const deletedProgramNames =
                (deletedProgramsResult.data ?? []).map(
                    (item) => item.program_name
                )

            const visibleDonations = (donationResult.data ?? []).filter(
                (donation) =>
                    !deletedProgramNames.includes(donation.program_name)
            )

            setDonations(visibleDonations)

            console.log(
                'Volunteer donation void status:',
                visibleDonations.map(d => ({
                    receipt: d.receipt_number,
                    is_voided: d.is_voided
                }))
            )
        }
    }


    // async function loadData() {
    //     setError('')

    //     const [programResult, donationResult] = await Promise.all([
    //         supabase
    //             .from('programs')
    //             .select('program_name')
    //             .eq('is_active', true)
    //             .maybeSingle(),

    //         supabase
    //             .from('donations')
    //             .select('*')
    //             .order('created_at', { ascending: false }),
    //     ])

    //     if (programResult.error) {
    //         setError(programResult.error.message)
    //     } else if (programResult.data) {
    //         setProgram(programResult.data.program_name)
    //     } else {
    //         setError('No active program found. Please contact the administrator.')
    //     }

    //     if (donationResult.error) {
    //         setError(donationResult.error.message)
    //     } else {
    //         setDonations(donationResult.data ?? [])
    //         console.log(
    //             'Volunteer donation void status:',
    //             donationResult.data?.map(d => ({
    //                 receipt: d.receipt_number,
    //                 is_voided: d.is_voided
    //             }))
    //         )
    //     }
    // }

    useEffect(() => {
        // Load donations when dashboard opens
        loadData()

        // Automatically refresh every 15 seconds
        const refreshInterval = setInterval(() => {
            loadData()
        }, 15000) 

        // Stop refreshing when dashboard closes
        return () => clearInterval(refreshInterval)
    }, [])


    async function addDonation(e, onlineStatus = null) {
        e?.preventDefault()

        if (
            !donorName.trim() ||
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0
        ) {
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
            setMessage('Donation saved successfully.')
        } else if (paymentStatus === 'failed') {
            setMessage('Donation recorded as failed.')
        } else {
            setMessage('Donation saved as pending.')
        }


        // if (paymentStatus === 'success') {
        //     setSelectedReceipt(data)
        //     setMessage('Donation saved successfully.')
        // } else if (paymentStatus === 'failed') {
        //     setMessage('Donation recorded as failed.')
        // } else {
        //     setMessage('Donation saved as pending.')
        // }
    }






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

    const successfulDonations = donations.filter(
        (d) =>
            d.payment_status === 'success' &&
            d.program_name === program &&
            !d.is_voided
    )

    // const successfulDonations = donations.filter(
    //     (d) => d.payment_status === 'success'
    // )

    const totalCollection = successfulDonations.reduce(
        (total, d) => total + Number(d.amount),
        0
    )

    const cashTotal = successfulDonations
        .filter((d) => d.payment_mode === 'Cash')
        .reduce((total, d) => total + Number(d.amount), 0)

    const onlineTotal = successfulDonations
        .filter((d) => d.payment_mode === 'Online')
        .reduce((total, d) => total + Number(d.amount), 0)

    const filteredDonations = donations.filter((d) => {
        const search = donationSearch.toLowerCase().trim()

        const matchesSearch =
            !search ||
            d.donor_name?.toLowerCase().includes(search) ||
            d.receipt_number?.toLowerCase().includes(search) ||
            String(d.mobile ?? '').includes(search)

        const matchesProgram =
            donationProgramFilter === 'All' ||
            d.program_name === donationProgramFilter

        const matchesPayment =
            donationPaymentFilter === 'All' ||
            d.payment_mode === donationPaymentFilter

        const status = d.is_voided ? 'voided' : d.payment_status

        const matchesStatus =
            donationStatusFilter === 'All' ||
            status === donationStatusFilter

        const donationDate = new Date(d.created_at)
            .toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })

        const matchesStartDate =
            !donationStartDate || donationDate >= donationStartDate

        const matchesEndDate =
            !donationEndDate || donationDate <= donationEndDate

        return (
            matchesSearch &&
            matchesProgram &&
            matchesPayment &&
            matchesStatus &&
            matchesStartDate &&
            matchesEndDate
        )
    })

    const totalPages = Math.ceil(filteredDonations.length / donationsPerPage)

    const startIndex = (donationCurrentPage - 1) * donationsPerPage

    const paginatedDonations = filteredDonations.slice(
        startIndex,
        startIndex + donationsPerPage
    )

    return (
        <div className="min-h-screen bg-[#faf6ed]">
            <header className="bg-[#8b3329] text-white p-5 shadow-md">
                <div className="max-w-5xl mx-auto flex justify-between items-center gap-3">
                    <div>
                        <p className="text-orange-100 text-sm">
                            || श्री स्वामी समर्थ ||
                        </p>
                        <h1 className="text-lg md:text-xl font-bold mt-1">
                            Shree Swami Samarth Datta Mandir
                        </h1>
                        <p className="text-orange-100 text-sm">
                            Hinjewadi, Pune
                        </p>
                    </div>

                    <div className="flex items-center gap-2">

                        <button
                            onClick={onLogout}
                            className="border border-white/50 rounded-lg px-3 py-2 text-sm"
                        >
                            Logout
                        </button>
                    </div>

                    {/* <button
                        onClick={onLogout}
                        className="border border-white/50 rounded-lg px-3 py-2 text-sm"
                    >
                        Logout
                    </button> */}
                </div>
            </header>

            <main className="max-w-5xl mx-auto p-4 md:p-6">
                <div className="mb-6">
                    <p className="text-sm text-[#8b3329] font-semibold">
                        सेवेकरी • VOLUNTEER PORTAL
                    </p>
                    <h2 className="text-2xl font-bold text-[#702b24] mt-2">
                        Namaskar 🙏
                    </h2>
                    <p className="text-slate-600 mt-1">
                        Welcome to the temple donation portal.
                    </p>
                </div>

                {error && (
                    <div className="bg-red-50 text-red-700 p-3 rounded-xl mb-4 text-sm">
                        {error}
                    </div>
                )}

                {message && (
                    <div className="bg-green-50 text-green-700 p-3 rounded-xl mb-4 text-sm">
                        {message}
                    </div>
                )}

                <section className="bg-white border border-orange-100 rounded-2xl p-5 shadow-sm mb-5">
                    <p className="text-xs font-semibold text-slate-500">
                        CURRENT ACTIVE PROGRAM
                    </p>
                    <h3 className="text-xl font-bold text-[#702b24] mt-2">
                        {program || 'Loading program...'}
                    </h3>
                    <p className="text-sm text-green-700 mt-1">
                        All new donations will be recorded under this program.
                    </p>
                </section>

                <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">

                    <div className="bg-white border border-green-100 rounded-2xl p-5 shadow-sm">
                        <p className="text-sm text-slate-500">Cash Collection</p>
                        <h3 className="text-2xl font-bold text-green-700 mt-2">
                            ₹{cashTotal.toLocaleString('en-IN')}
                        </h3>
                        <p className="text-xs text-slate-400 mt-2">
                            {successfulDonations.filter(
                                (d) => d.payment_mode === 'Cash'
                            ).length} successful donations
                        </p>
                    </div>

                    <div className="bg-white border border-blue-100 rounded-2xl p-5 shadow-sm">
                        <p className="text-sm text-slate-500">Online Collection</p>
                        <h3 className="text-2xl font-bold text-blue-700 mt-2">
                            ₹{onlineTotal.toLocaleString('en-IN')}
                        </h3>
                        <p className="text-xs text-slate-400 mt-2">
                            {successfulDonations.filter(
                                (d) => d.payment_mode === 'Online'
                            ).length} successful donations
                        </p>
                    </div>

                    <div className="bg-white border border-orange-100 rounded-2xl p-5 shadow-sm">
                        <p className="text-sm text-slate-500">Total Collection</p>
                        <h3 className="text-2xl font-bold text-[#8b3329] mt-2">
                            ₹{totalCollection.toLocaleString('en-IN')}
                        </h3>
                        <p className="text-xs text-slate-400 mt-2">
                            {successfulDonations.length} successful donations
                        </p>
                    </div>

                </section>

                <button
                    type="button"
                    onClick={() => {
                        setError('')
                        setMessage('')
                        setShowForm(true)
                    }}
                    className="w-full bg-[#8b3329] hover:bg-[#702b24] text-white rounded-2xl py-5 font-bold text-lg shadow-md mb-7"
                >
                    + Add Donation
                </button>


                <section className="bg-white border border-orange-100 rounded-2xl shadow-sm overflow-hidden">
                    <div className="p-5 border-b border-orange-100">
                        <h3 className="text-lg font-bold text-[#702b24]">
                            Recent Donations
                        </h3>
                        <p className="text-xs text-slate-400 mt-1">
                            Search and filter donation records
                        </p>

                        {/* Search */}
                        <input
                            type="text"
                            value={donationSearch}
                            onChange={(e) => {
                                setDonationSearch(e.target.value)
                                setDonationCurrentPage(1)
                            }}
                            placeholder="Search donor, receipt number or mobile..."
                            className="w-full mt-4 border border-orange-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
                        />

                        {/* Filters */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
                            <select
                                value={donationProgramFilter}
                                onChange={(e) => {
                                    setDonationProgramFilter(e.target.value)
                                    setDonationCurrentPage(1)
                                }}
                                className="border border-orange-200 rounded-xl px-3 py-3 text-sm bg-white"
                            >
                                <option value="All">All Programs</option>
                                {[...new Set(donations.map((d) => d.program_name).filter(Boolean))].map((name) => (
                                    <option key={name} value={name}>{name}</option>
                                ))}
                            </select>

                            <select
                                value={donationPaymentFilter}
                                onChange={(e) => {
                                    setDonationPaymentFilter(e.target.value)
                                    setDonationCurrentPage(1)
                                }}
                                className="border border-orange-200 rounded-xl px-3 py-3 text-sm bg-white"
                            >
                                <option value="All">All Payment Modes</option>
                                <option value="Cash">Cash</option>
                                <option value="Online">Online</option>
                            </select>

                            <select
                                value={donationStatusFilter}
                                onChange={(e) => {
                                    setDonationStatusFilter(e.target.value)
                                    setDonationCurrentPage(1)
                                }}
                                className="border border-orange-200 rounded-xl px-3 py-3 text-sm bg-white"
                            >
                                <option value="All">All Statuses</option>
                                <option value="success">Success</option>
                                <option value="pending">Pending</option>
                                <option value="failed">Failed</option>
                                <option value="voided">Voided</option>
                            </select>

                            <div>
                                <label className="block text-xs text-slate-500 mb-1">Start Date</label>
                                <input
                                    type="date"
                                    value={donationStartDate}
                                    onChange={(e) => {
                                        setDonationStartDate(e.target.value)
                                        setDonationCurrentPage(1)
                                    }}
                                    className="w-full border border-orange-200 rounded-xl px-3 py-3 text-sm"
                                />
                            </div>

                            <div>
                                <label className="block text-xs text-slate-500 mb-1">End Date</label>
                                <input
                                    type="date"
                                    value={donationEndDate}
                                    onChange={(e) => {
                                        setDonationEndDate(e.target.value)
                                        setDonationCurrentPage(1)
                                    }}
                                    className="w-full border border-orange-200 rounded-xl px-3 py-3 text-sm"
                                />
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    setDonationSearch('')
                                    setDonationProgramFilter('All')
                                    setDonationPaymentFilter('All')
                                    setDonationStatusFilter('All')
                                    setDonationStartDate('')
                                    setDonationEndDate('')
                                    setDonationCurrentPage(1)
                                }}
                                className="bg-orange-50 text-[#8b3329] border border-orange-200 rounded-xl px-3 py-3 text-sm font-semibold"
                            >
                                Clear Filters
                            </button>
                        </div>

                        <p className="text-xs text-slate-500 mt-4">
                            Showing {filteredDonations.length} of {donations.length} donations
                        </p>
                    </div>

                    {donations.length === 0 ? (
                        <div className="text-center py-10 text-slate-400">
                            <p className="text-3xl mb-2">🙏</p>
                            No donations recorded yet.
                        </div>
                    ) : filteredDonations.length === 0 ? (
                        <div className="text-center py-10 text-slate-400">
                            No donations match your filters.
                        </div>
                    ) : (
                        <>
                            <div className="divide-y">
                                {paginatedDonations.map((d) => (
                                    <div
                                        key={d.id}
                                        className="p-4 flex justify-between items-center gap-3"
                                    >
                                        <div className="min-w-0">
                                            <p className="font-semibold text-slate-800 truncate">
                                                {d.donor_name}
                                            </p>
                                            <p className="text-xs text-slate-500 mt-1">
                                                {d.receipt_number} • {d.payment_mode}
                                            </p>
                                            <p className="text-xs text-slate-400 mt-1">
                                                {new Date(d.created_at).toLocaleString('en-IN')}
                                            </p>

                                            {d.is_voided ? (
                                                <span className="inline-block text-xs font-bold mt-2 px-2 py-1 rounded-full bg-red-100 text-red-700">
                                                    VOIDED
                                                </span>
                                            ) : (
                                                <span className={`inline-block text-xs font-semibold mt-2 px-2 py-1 rounded-full ${d.payment_status === 'success'
                                                    ? 'bg-green-100 text-green-700'
                                                    : d.payment_status === 'failed'
                                                        ? 'bg-red-100 text-red-700'
                                                        : 'bg-yellow-100 text-yellow-700'
                                                    }`}>
                                                    {d.payment_status.toUpperCase()}
                                                </span>
                                            )}
                                        </div>

                                        <div className="text-right shrink-0">
                                            <p className="font-bold text-slate-800">
                                                ₹{Number(d.amount).toLocaleString('en-IN')}
                                            </p>
                                            {d.payment_status === 'success' && !d.is_voided && (
                                                <button
                                                    onClick={() => setSelectedReceipt(d)}
                                                    className="text-[#8b3329] text-sm font-semibold mt-2"
                                                >
                                                    View Receipt
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Pagination */}
                            <div className="p-4 border-t border-orange-100 flex items-center justify-between gap-3">
                                <p className="text-xs text-slate-500">
                                    Page {donationCurrentPage} of {totalPages}
                                </p>

                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        disabled={donationCurrentPage === 1}
                                        onClick={() => setDonationCurrentPage((page) => page - 1)}
                                        className="px-4 py-2 rounded-lg border border-orange-200 text-sm font-semibold disabled:opacity-40"
                                    >
                                        Previous
                                    </button>

                                    <button
                                        type="button"
                                        disabled={donationCurrentPage >= totalPages}
                                        onClick={() => setDonationCurrentPage((page) => page + 1)}
                                        className="px-4 py-2 rounded-lg bg-[#8b3329] text-white text-sm font-semibold disabled:opacity-40"
                                    >
                                        Next
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </section>


            </main>

            {/* DONATION DETAILS POPUP */}
            {showForm && (
                <div className="fixed inset-0 z-40 bg-black/60 flex items-center justify-center p-3">
                    <div className="bg-white rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl">
                        <div className="bg-[#8b3329] text-white p-5 rounded-t-2xl flex justify-between items-center">
                            <div>
                                <h3 className="text-lg font-bold">
                                    Add New Donation
                                </h3>
                                <p className="text-orange-100 text-xs mt-1">
                                    Enter donor details below
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowForm(false)}
                                className="text-2xl px-2"
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={addDonation} className="p-5 space-y-4">
                            <div className="bg-orange-50 rounded-xl p-3">
                                <p className="text-xs text-slate-500">
                                    ACTIVE PROGRAM
                                </p>
                                <p className="font-semibold text-[#702b24] mt-1">
                                    {program}
                                </p>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Donor Name *
                                </label>
                                <input
                                    value={donorName}
                                    onChange={(e) => setDonorName(e.target.value)}
                                    placeholder="Enter donor name"
                                    className="w-full border border-slate-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-orange-200"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Mobile Number (Optional)
                                </label>
                                <input
                                    type="tel"
                                    value={mobile}
                                    onChange={(e) => setMobile(e.target.value)}
                                    placeholder="Enter mobile number"
                                    className="w-full border border-slate-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-orange-200"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Donation Amount (₹) *
                                </label>
                                <input
                                    type="number"
                                    min="1"
                                    step="0.01"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    placeholder="Enter amount"
                                    className="w-full border border-slate-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-orange-200"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Payment Mode *
                                </label>
                                <div className="grid grid-cols-2 gap-3">
                                    {['Cash', 'Online'].map((mode) => (
                                        <button
                                            key={mode}
                                            type="button"
                                            onClick={() => setPaymentMode(mode)}
                                            className={`rounded-xl border-2 py-3 font-semibold ${paymentMode === mode
                                                ? 'border-[#8b3329] bg-orange-50 text-[#8b3329]'
                                                : 'border-slate-200 text-slate-600'
                                                }`}
                                        >
                                            {mode === 'Cash' ? '💵 Cash' : '📱 Online'}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {error && (
                                <p className="text-sm text-red-600 bg-red-50 rounded-lg p-3">
                                    {error}
                                </p>
                            )}

                            <div className="flex gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowForm(false)}
                                    className="flex-1 border border-slate-300 rounded-xl py-3 font-semibold"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving || !program}
                                    className="flex-1 bg-[#8b3329] text-white rounded-xl py-3 font-semibold disabled:opacity-50"
                                >
                                    {saving ? 'Saving...' : paymentMode === 'Online' ? 'Continue to QR' : 'Save Donation'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* UPI QR POPUP */}
            {showUpiQr && (
                <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-3">
                    <div className="bg-white rounded-2xl w-full max-w-sm p-5 shadow-2xl text-center max-h-[90vh] overflow-y-auto">
                        <h3 className="text-xl font-bold text-[#702b24]">
                            UPI Payment
                        </h3>
                        <p className="text-sm text-slate-500 mt-2">
                            Shree Swami Samarth Datta Mandir
                        </p>
                        <p className="text-3xl font-bold text-green-700 my-4">
                            ₹{Number(amount).toFixed(2)}
                        </p>

                        <div className="flex justify-center mb-4">
                            <QRCodeSVG value={upiPaymentLink} size={210} level="H" />
                        </div>

                        <p className="text-sm text-slate-600 mb-2">
                            UPI ID: {import.meta.env.VITE_UPI_ID}
                        </p>
                        <p className="text-xs text-orange-700 bg-orange-50 p-3 rounded-lg mb-4">
                            Please verify the actual payment in your UPI or bank app before confirming.
                        </p>

                        {error && (
                            <p className="text-sm text-red-600 mb-3">{error}</p>
                        )}

                        <div className="space-y-3">
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => addDonation(null, 'success')}
                                className="w-full bg-green-700 text-white rounded-xl py-3 font-semibold disabled:opacity-50"
                            >
                                {saving ? 'Saving...' : 'Payment Received'}
                            </button>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => addDonation(null, 'failed')}
                                className="w-full bg-red-600 text-white rounded-xl py-3 font-semibold disabled:opacity-50"
                            >
                                {saving ? 'Saving...' : 'Payment Failed'}
                            </button>
                            <button
                                type="button"
                                disabled={saving}
                                onClick={() => setShowUpiQr(false)}
                                className="w-full border rounded-xl py-3 font-semibold text-slate-600"
                            >
                                Back to Donation Details
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* RECEIPT POPUP */}


            {selectedReceipt && (
                <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-3 overflow-y-auto">
                    <div className="bg-white rounded-xl w-full max-w-md p-4 shadow-2xl my-auto">

                        <div id="receipt-print" className="receipt-paper text-slate-900">

                            {/* Temple Header */}
                            <div className="text-center border-b border-dashed border-slate-400 pb-2">
                                <p className="text-orange-700 text-lg font-bold">
                                    || श्री स्वामी समर्थ ||
                                </p>

                                <h2 className="text-sm font-bold mt-1 whitespace-nowrap">
                                    SHREE SWAMI SAMARTH DATTA MANDIR
                                </h2>

                                <p className="text-sm">Hinjewadi, Pune</p>

                                <p className="font-bold text-sm mt-2 tracking-wide">
                                    DONATION RECEIPT
                                </p>

                                <p className="text-sm font-semibold mt-1">
                                    {selectedReceipt.program_name}
                                </p>

                                <p className="text-right text-[8px] font-medium text-slate-600 mb-1">
                                    Reg. No. Pune /0001500/2023
                                </p>
                            </div>

                            {/* Receipt Information */}
                            <div className="py-2 text-sm space-y-2">

                                <div className="flex justify-between gap-2">
                                    <span className="font-medium">Receipt No.</span>
                                    <span className="font-bold text-right">
                                        {selectedReceipt.receipt_number}
                                    </span>
                                </div>

                                <div className="flex justify-between gap-2">
                                    <span className="font-medium">Date & Time</span>
                                    <span className="font-medium text-right">
                                        {new Date(selectedReceipt.created_at).toLocaleString('en-IN')}
                                    </span>
                                </div>

                                <div className="border-t border-dashed border-slate-300 pt-2 space-y-2">

                                    <div className="flex justify-between gap-2">
                                        <span className="font-medium">Donor Name</span>
                                        <span className="font-semibold text-right break-all">
                                            {selectedReceipt.donor_name}
                                        </span>
                                    </div>

                                    {selectedReceipt.mobile && (
                                        <div className="flex justify-between gap-2">
                                            <span className="font-medium">Mobile</span>
                                            <span className="font-medium">
                                                {selectedReceipt.mobile}
                                            </span>
                                        </div>
                                    )}

                                    <div className="flex justify-between gap-2">
                                        <span className="font-medium">Payment Mode</span>
                                        <span className="font-semibold">
                                            {selectedReceipt.payment_mode}
                                        </span>
                                    </div>

                                    <div className="flex justify-between gap-2">
                                        <span className="font-medium">Payment Status</span>
                                        <span className="font-bold">
                                            {selectedReceipt.payment_status.toUpperCase()}
                                        </span>
                                    </div>

                                </div>
                            </div>

                            {/* Donation Amount */}
                            <div className="border-y-2 border-dashed border-slate-400 py-2 text-center">
                                <p className="font-bold text-sm">
                                    DONATION AMOUNT
                                </p>

                                <p className="font-bold text-2xl text-slate-900 mt-1">
                                    ₹{Number(selectedReceipt.amount).toLocaleString('en-IN')}
                                </p>

                                <p className="text-sm mt-1">
                                    {amountInWords(selectedReceipt.amount)}
                                </p>
                            </div>

                            {/* Footer */}
                            <div className="text-center pt-3">
                                <p className="text-sm">
                                    धन्यवाद! 🙏
                                </p>

                                <p className="font-bold mt-2">
                                    ॥ श्री गुरुदेव दत्त ॥
                                </p>

                            </div>

                        </div>

                        {/* Buttons */}
                        <div className="no-print flex gap-3 mt-4">
                            <button
                                onClick={printReceiptImage}
                                className="flex-1 bg-[#8b3329] text-white rounded-lg py-3 font-semibold"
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

                        {/* New 58mm Printer Template Preview */}
                        <div className="mt-5 border-t border-dashed pt-4">
                            <p className="text-center text-sm font-bold text-slate-700 mb-3">
                                58mm Printer Template Preview
                            </p>

                            {/* <div className="flex justify-center">
                                <PrinterReceipt
                                    receipt={selectedReceipt}
                                    amountInWords={amountInWords}
                                    receiptRef={printerReceiptRef}
                                /> */}
                            <div
                                style={{
                                    position: 'fixed',
                                    left: '-10000px',
                                    top: 0,
                                    width: '54mm',
                                    background: '#ffffff',
                                }}
                            >
                                <PrinterReceipt
                                    receipt={selectedReceipt}
                                    amountInWords={amountInWords}
                                    receiptRef={printerReceiptRef}
                                />
                            </div>
                        </div>


                    </div>
                </div>
            )}


            {/* {selectedReceipt && (
                <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-3 overflow-y-auto">
                    <div className="bg-white rounded-xl w-full max-w-md p-5 shadow-2xl my-auto">
                        <div id="receipt-print" className="receipt-paper text-slate-900">
                            <div className="text-center border-b-2 border-dashed border-slate-400 pb-4">
                                <p className="text-[#8b3329] text-lg font-bold">
                                    || श्री स्वामी समर्थ ||
                                </p>
                                <h2 className="text-xl font-bold mt-2">
                                    Shree Swami Samarth Dutta Mandir
                                </h2>
                                <p className="text-sm">Hinjewadi, Pune</p>
                                <h3 className="text-lg font-bold mt-4">
                                    DONATION RECEIPT
                                </h3>
                                <p className="text-sm">
                                    {selectedReceipt.program_name}
                                </p>
                            </div>

                            <div className="py-4 space-y-3 text-sm">
                                <div className="flex justify-between gap-2">
                                    <span>Receipt No.</span>
                                    <strong>{selectedReceipt.receipt_number}</strong>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <span>Date & Time</span>
                                    <span className="text-right">
                                        {new Date(selectedReceipt.created_at).toLocaleString('en-IN')}
                                    </span>
                                </div>
                                <div className="border-t border-dashed pt-3 space-y-3">
                                    <div className="flex justify-between gap-2">
                                        <span>Donor Name</span>
                                        <strong>{selectedReceipt.donor_name}</strong>
                                    </div>
                                    {selectedReceipt.mobile && (
                                        <div className="flex justify-between gap-2">
                                            <span>Mobile</span>
                                            <span>{selectedReceipt.mobile}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between gap-2">
                                        <span>Payment Mode</span>
                                        <strong>{selectedReceipt.payment_mode}</strong>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <span>Payment Status</span>
                                        <strong>{selectedReceipt.payment_status.toUpperCase()}</strong>
                                    </div>
                                </div>
                            </div>

                            <div className="border-y-2 border-dashed border-slate-400 py-4 text-center">
                                <p className="font-bold text-lg">Donation Amount</p>
                                <p className="font-bold text-2xl">
                                    ₹{Number(selectedReceipt.amount).toLocaleString('en-IN')}
                                </p>
                                <p className="text-sm mt-2">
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
                                className="flex-1 bg-[#8b3329] text-white rounded-lg py-3 font-semibold"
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
            )} */}
        </div>
    )


}

export default VolunteerDashboard
