import { useEffect, useState, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../supabase'
import { QRCodeSVG } from 'qrcode.react'
import PrinterReceipt from './PrinterReceipt'
import { toPng } from 'html-to-image'
import MahaprasadManagement from './MahaprasadManagement'


function VolunteerDashboard({ onLogout }) {

    const [program, setProgram] = useState('')
    const [donations, setDonations] = useState([])
    const navigate = useNavigate()
    const location = useLocation()

    const [donorName, setDonorName] = useState('')
    const [mobile, setMobile] = useState('')
    const [amount, setAmount] = useState('')
    const [paymentMode, setPaymentMode] = useState('Cash')
    // const [activeSection, setActiveSection] = useState('home')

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
    const [sidebarOpen, setSidebarOpen] = useState(true)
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

        // Online donations can only be saved after confirmation.
        if (
            paymentMode === 'Online' &&
            !['success', 'failed'].includes(onlineStatus)
        ) {
            setError('')
            return
        }

        setSaving(true)
        setError('')
        setMessage('')

        // Cash is automatically successful.
        // Online uses the volunteer's confirmation.
        const paymentStatus =
            paymentMode === 'Cash' ? 'success' : onlineStatus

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
        }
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
        <div className="h-screen overflow-hidden bg-[#faf6ed]">
            <div className="flex h-full overflow-hidden">


                {/* Desktop Sidebar */}
                {sidebarOpen && (
                    <aside className="hidden md:flex md:w-64 md:shrink-0 md:flex-col bg-white border-r border-orange-100 h-[calc(100vh-0px)] sticky top-0 self-start shadow-sm">



                        {/* Temple Branding */}
                        <div className="px-4 py-5 border-b border-orange-100">
                            <div className="flex items-center gap-3">

                                <div className="w-11 h-11 shrink-0 rounded-xl bg-orange-50 flex items-center justify-center text-2xl">
                                    🙏
                                </div>

                                <div className="min-w-0 flex-1">
                                    <h2 className="text-lg font-bold text-[#8b3329] whitespace-nowrap">
                                        श्री स्वामी समर्थ
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-1">
                                        Volunteer Portal
                                    </p>
                                </div>

                                {/* Collapse Sidebar */}
                                <button
                                    type="button"
                                    onClick={() => setSidebarOpen(false)}
                                    aria-label="Collapse sidebar"
                                    title="Collapse sidebar"
                                    className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg border border-orange-100 text-slate-500 hover:bg-orange-50 hover:text-[#8b3329] transition-colors"
                                >
                                    <svg
                                        width="18"
                                        height="18"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <rect x="3" y="4" width="18" height="16" rx="2" />
                                        <path d="M9 4v16" />
                                        <path d="m15 9-3 3 3 3" />
                                    </svg>
                                </button>

                            </div>
                        </div>



                        {/* Navigation */}
                        <nav className="flex-1 px-4 py-7 space-y-2">

                            <p className="px-3 mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                Main Menu
                            </p>

                            {/* Home */}
                            <button
                                onClick={() => navigate('/volunteer')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${location.pathname === '/volunteer'
                                    ? 'bg-orange-100 text-[#8b3329] shadow-sm'
                                    : 'text-slate-600 hover:bg-orange-50 hover:text-[#8b3329]'
                                    }`}
                                aria-current={location.pathname === '/volunteer' ? 'page' : undefined}
                            >
                                <span className="text-xl">🏠</span>
                                <span>Home</span>
                                {location.pathname === '/volunteer' && (
                                    <span className="ml-auto w-2 h-2 rounded-full bg-[#8b3329]"></span>
                                )}
                            </button>

                            {/* Donation Management */}
                            <button
                                onClick={() => navigate('/volunteer/donations')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${location.pathname.startsWith('/volunteer/donations')
                                    ? 'bg-orange-100 text-[#8b3329] shadow-sm'
                                    : 'text-slate-600 hover:bg-orange-50 hover:text-[#8b3329]'
                                    }`}
                                aria-current={location.pathname.startsWith('/volunteer/donations') ? 'page' : undefined}
                            >
                                <span className="text-xl">🙏</span>
                                <span className="whitespace-nowrap">Donation Management</span>
                                {location.pathname.startsWith('/volunteer/donations') && (
                                    <span className="ml-auto w-2 h-2 rounded-full bg-[#8b3329]"></span>
                                )}
                            </button>

                            {/* Mahaprasad Management */}
                            <button
                                onClick={() => navigate('/volunteer/mahaprasad')}
                                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${location.pathname.startsWith('/volunteer/mahaprasad')
                                    ? 'bg-orange-100 text-[#8b3329] shadow-sm'
                                    : 'text-slate-600 hover:bg-orange-50 hover:text-[#8b3329]'
                                    }`}
                                aria-current={location.pathname.startsWith('/volunteer/mahaprasad') ? 'page' : undefined}
                            >
                                <span className="text-xl">🍚</span>
                                <span className="whitespace-nowrap">Mahaprasad Management</span>
                                {location.pathname.startsWith('/volunteer/mahaprasad') && (
                                    <span className="ml-auto w-2 h-2 rounded-full bg-[#8b3329]"></span>
                                )}
                            </button>

                        </nav>

                        {/* Sidebar Footer */}
                        <div className="px-5 py-5 border-t border-orange-100">
                            <div className="bg-orange-50 rounded-xl p-3">
                                <p className="text-xs font-semibold text-[#8b3329]">
                                    ॥ श्री स्वामी समर्थ ॥
                                </p>
                                <p className="text-[11px] text-slate-500 mt-1">
                                    Seva with devotion 🙏
                                </p>
                            </div>
                        </div>

                    </aside>
                )}


                {/* Main Content Area */}
                <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">



                    <header className="sticky top-0 z-30 shrink-0 w-full bg-[#8b3329] text-white shadow-md">
                        <div className="w-full px-5 md:px-8 py-5 flex justify-between items-center gap-4">

                            {/* Header Left Section */}
                            <div className="flex items-center gap-3 min-w-0">

                                {/* Sidebar Toggle */}

                                {/* Expand Sidebar - visible only when sidebar is closed */}
                                {!sidebarOpen && (
                                    <button
                                        type="button"
                                        onClick={() => setSidebarOpen(true)}
                                        aria-label="Expand sidebar"
                                        title="Expand sidebar"
                                        className="shrink-0 w-10 h-10 flex items-center justify-center rounded-lg border border-white/30 hover:bg-white/15 transition-colors"
                                    >
                                        <svg
                                            width="20"
                                            height="20"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        >
                                            <rect x="3" y="4" width="18" height="16" rx="2" />
                                            <path d="M9 4v16" />
                                            <path d="m13 9 3 3-3 3" />
                                        </svg>
                                    </button>
                                )}

                                {/* Temple Information */}
                                <div className="min-w-0">
                                    <p className="text-orange-200 text-sm md:text-base font-medium">
                                        ॥ श्री स्वामी समर्थ ॥
                                    </p>

                                    <h1 className="text-lg md:text-2xl font-bold mt-1 tracking-wide">
                                        Shree Swami Samarth Datta Mandir
                                    </h1>

                                    <p className="text-orange-100 text-xs md:text-sm mt-1">
                                        <span className="mr-1">📍</span>
                                        Hinjewadi, Pune
                                    </p>
                                </div>
                            </div>

                            {/* Logout */}
                            <button
                                onClick={onLogout}
                                className="shrink-0 flex items-center gap-2 border border-orange-200/50 bg-white/10 hover:bg-white/20 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200"
                            >
                                <span>↪</span>
                                Logout
                            </button>

                        </div>
                    </header>


                    <main className="w-full max-w-5xl mx-auto p-4 pb-24 md:p-6 flex-1 min-h-0 overflow-y-auto">

                        {location.pathname === '/volunteer' ? (
                            <div>
                                <div className="text-center mb-8 mt-4">
                                    <p className="text-sm font-semibold text-[#8b3329]">
                                        सेवेकरी • VOLUNTEER PORTAL
                                    </p>

                                    <h2 className="text-2xl font-bold text-[#702b24] mt-2">
                                        Namaskar 🙏
                                    </h2>

                                    <p className="text-slate-600 mt-2">
                                        What would you like to manage today?
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <button
                                        type="button"
                                        onClick={() => navigate('/volunteer/donations')}
                                        className="bg-white border-2 border-orange-200 hover:border-[#8b3329] rounded-2xl p-7 text-left shadow-sm hover:shadow-lg transition"
                                    >
                                        <div className="text-4xl mb-4">🙏</div>
                                        <h3 className="text-xl font-bold text-[#702b24]">
                                            Donation Management
                                        </h3>
                                        <p className="text-sm text-slate-500 mt-2">
                                            Manage donations, collections, payment records and receipts.
                                        </p>
                                        <p className="text-[#8b3329] font-semibold mt-5">
                                            Open Donation Management →
                                        </p>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => navigate('/volunteer/mahaprasad')}
                                        className="bg-white border-2 border-orange-200 hover:border-[#8b3329] rounded-2xl p-7 text-left shadow-sm hover:shadow-lg transition"
                                    >
                                        <div className="text-4xl mb-4">🍛</div>
                                        <h3 className="text-xl font-bold text-[#702b24]">
                                            Mahaprasad Management
                                        </h3>
                                        <p className="text-sm text-slate-500 mt-2">
                                            Manage Mahaprasad registrations, financial seva and material seva.
                                        </p>
                                        <p className="text-[#8b3329] font-semibold mt-5">
                                            Open Mahaprasad Management →
                                        </p>
                                    </button>
                                </div>
                            </div>
                        ) : location.pathname === '/volunteer/donations' ? (
                            <>
                                <div className="mb-5">
                                    <button
                                        type="button"
                                        onClick={() => navigate('/volunteer')}
                                        className="text-[#8b3329] font-semibold text-sm"
                                    >
                                        ← Back to Volunteer Portal
                                    </button>
                                </div>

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

                            </>
                        ) : location.pathname === '/volunteer/mahaprasad' ? (
                            <MahaprasadManagement />
                        ) : (
                            <div className="bg-white rounded-2xl p-6 text-center shadow-sm">
                                <h2 className="text-xl font-bold text-[#702b24]">
                                    Mahaprasad Management
                                </h2>

                                <p className="text-slate-500 mt-2">
                                    We will build this section next.
                                </p>

                                <button
                                    type="button"
                                    onClick={() => navigate('/volunteer')}
                                    className="mt-5 bg-[#8b3329] text-white px-5 py-3 rounded-xl font-semibold"
                                >
                                    Back to Volunteer Portal
                                </button>
                            </div>
                        )}
                    </main>
                </div>

                {/* Mobile Bottom Navigation */}
                <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-orange-200 shadow-[0_-4px_15px_rgba(0,0,0,0.08)]">
                    <div className="grid grid-cols-3 h-16">

                        {/* Home */}
                        <button
                            type="button"
                            onClick={() => navigate('/volunteer')}
                            className={`flex flex-col items-center justify-center gap-1 ${location.pathname === '/volunteer'
                                ? 'text-[#8b3329] bg-orange-50'
                                : 'text-slate-500'
                                }`}
                        >
                            <span className="text-xl">🏠</span>
                            <span className="text-xs font-semibold">Home</span>
                        </button>

                        {/* Donations */}
                        <button
                            type="button"
                            onClick={() => navigate('/volunteer/donations')}
                            className={`flex flex-col items-center justify-center gap-1 ${location.pathname.startsWith('/volunteer/donations')
                                ? 'text-[#8b3329] bg-orange-50'
                                : 'text-slate-500'
                                }`}
                        >
                            <span className="text-xl">🙏</span>
                            <span className="text-xs font-semibold">Donations</span>
                        </button>

                        {/* Mahaprasad */}
                        <button
                            type="button"
                            onClick={() => navigate('/volunteer/mahaprasad')}
                            className={`flex flex-col items-center justify-center gap-1 ${location.pathname.startsWith('/volunteer/mahaprasad')
                                ? 'text-[#8b3329] bg-orange-50'
                                : 'text-slate-500'
                                }`}
                        >
                            <span className="text-xl">🍚</span>
                            <span className="text-xs font-semibold">Mahaprasad</span>
                        </button>

                    </div>
                </nav>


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

            </div>
        </div>
    )


}

export default VolunteerDashboard
