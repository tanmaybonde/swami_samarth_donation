import { useEffect, useState } from 'react'
import { supabase } from '../supabase'
import { QRCodeSVG } from 'qrcode.react'
import MahaprasadManagement from "./admin/MahaprasadManagement";
import MahaprasadMenuSettings from "./admin/MahaprasadMenuSettings";
import * as XLSX from 'xlsx'

function AdminDashboard({ onLogout }) {

    const [error, setError] = useState('')
    const [donations, setDonations] = useState([])
    const [donationProgramFilter, setDonationProgramFilter] = useState('All')
    const [donationStartDate, setDonationStartDate] = useState('')
    const [donationEndDate, setDonationEndDate] = useState('')

    const [donationSearch, setDonationSearch] = useState('')
    const [donationPaymentFilter, setDonationPaymentFilter] = useState('All')
    const [donationStatusFilter, setDonationStatusFilter] = useState('All')
    const [donationCurrentPage, setDonationCurrentPage] = useState(1)

    const donationsPerPage = 10

    const [program, setProgram] = useState('Dutta Jayanti')
    const [newProgram, setNewProgram] = useState('Dutta Jayanti')
    const [programs, setPrograms] = useState([])

    const [deletedProgramNames, setDeletedProgramNames] = useState([])
    const [selectedProgramForDeletion, setSelectedProgramForDeletion] = useState(null)
    const [deletingProgram, setDeletingProgram] = useState(false)

    const [showProgramForm, setShowProgramForm] = useState(false)
    const [programSaving, setProgramSaving] = useState(false)
    const [newProgramName, setNewProgramName] = useState('')
    const [showProgramManagement, setShowProgramManagement] = useState(false)

    const [showForm, setShowForm] = useState(false)
    const [selectedReceipt, setSelectedReceipt] = useState(null)
    const [selectedDonation, setSelectedDonation] = useState(null)
    const [voidReason, setVoidReason] = useState('')
    const [voiding, setVoiding] = useState(false)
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
                    .eq('is_deleted', false)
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
            const allPrograms = programsResult.data ?? []

            setPrograms(
                allPrograms.filter((item) => !item.is_deleted)
            )

            setDeletedProgramNames(
                allPrograms
                    .filter((item) => item.is_deleted)
                    .map((item) => item.program_name)
            )
        }

        // if (programsResult.error) {
        //     setError(programsResult.error.message)
        // } else {
        //     setPrograms(programsResult.data ?? [])
        // }
    }


    // report export code


    function exportDonationReport() {
        // Apply the existing program and date filters
        const filteredDonations = visibleDonations.filter((donation) => {
            const donationDate = new Date(donation.created_at).toLocaleDateString(
                'en-CA',
                { timeZone: 'Asia/Kolkata' }
            )

            const matchesProgram =
                donationProgramFilter === 'All' ||
                donation.program_name === donationProgramFilter

            const matchesStartDate =
                !donationStartDate || donationDate >= donationStartDate

            const matchesEndDate =
                !donationEndDate || donationDate <= donationEndDate

            return matchesProgram && matchesStartDate && matchesEndDate
        })

        if (filteredDonations.length === 0) {
            setError('No donation records found for the selected filters.')
            return
        }

        setError('')

        // Calculate collection totals
        // Separate active and voided donations
        const activeDonations = filteredDonations.filter(
            (d) => !d.is_voided
        )

        const voidedDonations = filteredDonations.filter(
            (d) => d.is_voided
        )

        // Calculate collection totals using active donations only
        const successful = activeDonations.filter(
            (d) => d.payment_status === 'success'
        )

        const pending = activeDonations.filter(
            (d) => d.payment_status === 'pending'
        )

        const failed = activeDonations.filter(
            (d) => d.payment_status === 'failed'
        )

        const getTotal = (records) =>
            records.reduce((sum, d) => sum + Number(d.amount), 0)

        const cashRecords = successful.filter(
            (d) => d.payment_mode === 'Cash'
        )

        const onlineRecords = successful.filter(
            (d) => d.payment_mode === 'Online'
        )

        const totalCollection = getTotal(successful)
        const cashCollection = getTotal(cashRecords)
        const onlineCollection = getTotal(onlineRecords)

        const formatAmount = (amount) => Number(amount || 0)

        const formatDate = (date) =>
            new Date(date).toLocaleString('en-IN', {
                timeZone: 'Asia/Kolkata',
            })

        // Sheet 1: Collection Summary
        const summaryData = [
            ['SHREE SWAMI SAMARTH DATTA MANDIR'],
            ['DONATION COLLECTION REPORT'],
            ['Program Filter', donationProgramFilter],
            ['Start Date', donationStartDate || 'All Dates'],
            ['End Date', donationEndDate || 'All Dates'],
            ['Report Generated', new Date().toLocaleString('en-IN')],
            [],
            ['Collection Summary', 'Count', 'Amount (INR)'],
            ['Total Collection', successful.length, totalCollection],
            ['Cash Collection', cashRecords.length, cashCollection],
            ['Online Collection', onlineRecords.length, onlineCollection],
            ['Pending Donations', pending.length, getTotal(pending)],
            ['Failed Donations', failed.length, getTotal(failed)],
            ['Voided Donations', voidedDonations.length, getTotal(voidedDonations)],
            ['Total Donation Records (Including Voided)', filteredDonations.length, getTotal(filteredDonations)],
        ]

        // Sheet 2: Donation Details
        const donationDetails = filteredDonations.map((d) => ({
            'Receipt Number': d.receipt_number || '',
            'Date & Time': formatDate(d.created_at),
            'Donor Name': d.donor_name,
            'Mobile Number': d.mobile || '',
            'Program Name': d.program_name,
            'Payment Mode': d.payment_mode,
            'Payment Status': d.is_voided
                ? 'VOIDED'
                : d.payment_status.toUpperCase(),
            'Amount (INR)': formatAmount(d.amount),
            'Transaction Reference': d.transaction_reference || '',
            'Void Reason': d.void_reason || '',
            'Voided At': d.voided_at ? formatDate(d.voided_at) : '',
        }))

        // Sheet 3: Program-wise Collection
        const programNames = [
            ...new Set(filteredDonations.map((d) => d.program_name)),
        ]

        const programReport = programNames.map((name) => {
            const records = activeDonations.filter(
                (d) =>
                    d.program_name === name &&
                    d.payment_status === 'success'
            )

            const cash = getTotal(
                records.filter((d) => d.payment_mode === 'Cash')
            )

            const online = getTotal(
                records.filter((d) => d.payment_mode === 'Online')
            )

            return {
                'Program Name': name,
                'Successful Donations': records.length,
                'Cash Collection (INR)': cash,
                'Online Collection (INR)': online,
                'Total Collection (INR)': cash + online,
            }
        })

        // Sheet 4: Payment-wise Collection
        const paymentReport = ['Cash', 'Online'].map((mode) => {
            const records = successful.filter(
                (d) => d.payment_mode === mode
            )

            return {
                'Payment Mode': mode,
                'Successful Donations': records.length,
                'Total Collection (INR)': getTotal(records),
            }
        })

        // Sheet 5: Date-wise Collection
        const dates = [
            ...new Set(
                filteredDonations.map((d) =>
                    new Date(d.created_at).toLocaleDateString('en-CA', {
                        timeZone: 'Asia/Kolkata',
                    })
                )
            ),
        ].sort()

        const dateReport = dates.map((date) => {
            const records = filteredDonations.filter(
                (d) =>
                    new Date(d.created_at).toLocaleDateString('en-CA', {
                        timeZone: 'Asia/Kolkata',
                    }) === date
            )

            const successfulRecords = records.filter(
                (d) => d.payment_status === 'success' && !d.is_voided
            )

            const cash = getTotal(
                successfulRecords.filter((d) => d.payment_mode === 'Cash')
            )

            const online = getTotal(
                successfulRecords.filter((d) => d.payment_mode === 'Online')
            )

            return {
                'Date': date,
                'Total Records': records.length,
                'Successful Donations': successfulRecords.length,
                'Cash Collection (INR)': cash,
                'Online Collection (INR)': online,
                'Total Collection (INR)': cash + online,
                'Pending Count': records.filter(
                    (d) => !d.is_voided && d.payment_status === 'pending'
                ).length,
                'Failed Count': records.filter(
                    (d) => !d.is_voided && d.payment_status === 'failed'
                ).length,
                'Voided Count': records.filter(
                    (d) => d.is_voided
                ).length,
            }
        })

        // Create Excel workbook
        const workbook = XLSX.utils.book_new()

        const summarySheet = XLSX.utils.aoa_to_sheet(summaryData)
        const detailsSheet = XLSX.utils.json_to_sheet(donationDetails)
        const programSheet = XLSX.utils.json_to_sheet(programReport)
        const paymentSheet = XLSX.utils.json_to_sheet(paymentReport)
        const dateSheet = XLSX.utils.json_to_sheet(dateReport)

        // Set readable column widths
        summarySheet['!cols'] = [
            { wch: 30 },
            { wch: 15 },
            { wch: 20 },
        ]

        detailsSheet['!cols'] = [
            { wch: 18 },
            { wch: 24 },
            { wch: 25 },
            { wch: 16 },
            { wch: 25 },
            { wch: 15 },
            { wch: 18 },
            { wch: 18 },
            { wch: 25 },
            { wch: 25 },
            { wch: 22 },
        ]

        programSheet['!cols'] = [
            { wch: 28 },
            { wch: 22 },
            { wch: 22 },
            { wch: 22 },
            { wch: 22 },
        ]

        paymentSheet['!cols'] = [
            { wch: 20 },
            { wch: 24 },
            { wch: 25 },
        ]

        dateSheet['!cols'] = [
            { wch: 16 },
            { wch: 16 },
            { wch: 22 },
            { wch: 22 },
            { wch: 22 },
            { wch: 22 },
            { wch: 16 },
            { wch: 16 },
            { wch: 16 },
        ]

        // Enable filters on detailed reports
        if (donationDetails.length > 0) {
            detailsSheet['!autofilter'] = {
                ref: detailsSheet['!ref'],
            }
        }

        if (programReport.length > 0) {
            programSheet['!autofilter'] = {
                ref: programSheet['!ref'],
            }
        }

        if (dateReport.length > 0) {
            dateSheet['!autofilter'] = {
                ref: dateSheet['!ref'],
            }
        }

        // Add all five sheets
        XLSX.utils.book_append_sheet(workbook, summarySheet, 'Collection Summary')
        XLSX.utils.book_append_sheet(workbook, detailsSheet, 'Donation Details')
        XLSX.utils.book_append_sheet(workbook, programSheet, 'Program Wise')
        XLSX.utils.book_append_sheet(workbook, paymentSheet, 'Payment Wise')
        XLSX.utils.book_append_sheet(workbook, dateSheet, 'Date Wise')

        // Download Excel file
        const fileName = `Temple_Donation_Report_${new Date()
            .toISOString()
            .slice(0, 10)}.xlsx`

        XLSX.writeFile(workbook, fileName)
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
            setMessage('Payment verified and donation saved successfully.')
        } else if (paymentStatus === 'failed') {
            setSelectedReceipt(null)
            setMessage(
                'Donation recorded as failed. It is excluded from collection totals.'
            )
        } else {
            setSelectedReceipt(null)
            setMessage('Donation saved as pending.')
        }
    }


    async function createProgram(e) {
        e.preventDefault()

        const name = newProgramName.trim()

        if (!name) {
            setError('Please enter a program name.')
            return
        }

        setProgramSaving(true)
        setError('')
        setMessage('')

        const { error } = await supabase
            .from('programs')
            .insert({ program_name: name, is_active: false })

        setProgramSaving(false)

        if (error) {
            setError(error.message)
            return
        }

        setNewProgramName('')
        setShowProgramForm(false)
        setMessage('New program created successfully.')

        await loadData()
    }

    async function activateProgram(programId) {
        setError('')
        setMessage('')

        const { error } = await supabase.rpc('activate_program', {
            p_program_id: programId,
        })

        if (error) {
            setError(error.message)
            return
        }

        setMessage('Active program updated successfully.')

        await loadData()
    }


    async function deleteProgram() {
        if (!selectedProgramForDeletion) return

        setDeletingProgram(true)
        setError('')
        setMessage('')

        const { error } = await supabase.rpc('soft_delete_program', {
            p_program_id: selectedProgramForDeletion.id,
        })

        setDeletingProgram(false)

        if (error) {
            setError(error.message)
            return
        }

        setSelectedProgramForDeletion(null)

        setMessage(
            'Program deleted successfully. Its donations are excluded from reports.'
        )

        await loadData()
    }



    async function voidDonation() {
        if (!selectedDonation) return

        if (!voidReason.trim()) {
            setError('Please provide a reason for voiding this donation.')
            return
        }

        setVoiding(true)
        setError('')
        setMessage('')

        const { error } = await supabase.rpc('void_donation', {
            p_donation_id: selectedDonation.id,
            p_reason: voidReason.trim(),
        })

        setVoiding(false)

        if (error) {
            setError(error.message)
            return
        }

        setSelectedDonation(null)
        setVoidReason('')
        setMessage('Donation successfully voided. It has been excluded from collection totals.')

        await loadData()
    }


    function getProgramCollection(programName) {
        const programDonations = visibleDonations.filter(
            (d) =>
                d.program_name === programName &&
                d.payment_status === 'success' &&
                !d.is_voided
        )

        const cash = programDonations
            .filter((d) => d.payment_mode === 'Cash')
            .reduce((total, d) => total + Number(d.amount), 0)

        const online = programDonations
            .filter((d) => d.payment_mode === 'Online')
            .reduce((total, d) => total + Number(d.amount), 0)

        return { cash, online, total: cash + online }
    }


    // function getProgramCollection(programName) {
    //     const programDonations = donations.filter(
    //         (d) =>
    //             d.program_name === programName &&
    //             d.payment_status === 'success' &&
    //             !d.is_voided
    //     )

    //     const cash = programDonations
    //         .filter((d) => d.payment_mode === 'Cash')
    //         .reduce((total, d) => total + Number(d.amount), 0)

    //     const online = programDonations
    //         .filter((d) => d.payment_mode === 'Online')
    //         .reduce((total, d) => total + Number(d.amount), 0)

    //     return { cash, online, total: cash + online }
    // }


    // Exclude donations belonging to deleted programs
    const visibleDonations = donations.filter(
        (d) => !deletedProgramNames.includes(d.program_name)
    )

    const activeProgramDonations = visibleDonations.filter(
        (d) =>
            d.program_name === program &&
            d.payment_status === 'success' &&
            !d.is_voided
    )

    const cashTotal = activeProgramDonations
        .filter((d) => d.payment_mode === 'Cash')
        .reduce((total, d) => total + Number(d.amount), 0)

    const onlineTotal = activeProgramDonations
        .filter((d) => d.payment_mode === 'Online')
        .reduce((total, d) => total + Number(d.amount), 0)

    const totalCollection = cashTotal + onlineTotal

    const successfulDonations = visibleDonations.filter(
        (d) =>
            d.program_name === program &&
            d.payment_status === 'success' &&
            !d.is_voided
    )

    const cashDonations = successfulDonations.filter(
        (d) => d.payment_mode === 'Cash'
    )

    const onlineDonations = successfulDonations.filter(
        (d) => d.payment_mode === 'Online'
    )

    const total = totalCollection

    // Filter donations
    const filteredDonations = visibleDonations.filter((d) => {
        const search = donationSearch.toLowerCase().trim()

        const matchesSearch =
            !search ||
            d.donor_name?.toLowerCase().includes(search) ||
            d.receipt_number?.toLowerCase().includes(search) ||
            d.mobile?.toString().includes(search)

        const matchesProgram =
            donationProgramFilter === 'All' ||
            d.program_name === donationProgramFilter

        const matchesPayment =
            donationPaymentFilter === 'All' ||
            d.payment_mode === donationPaymentFilter

        const donationStatus = d.is_voided ? 'voided' : d.payment_status

        const matchesStatus =
            donationStatusFilter === 'All' ||
            donationStatus === donationStatusFilter

        const donationDate = new Date(d.created_at).toLocaleDateString('en-CA', {
            timeZone: 'Asia/Kolkata',
        })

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


    // Pagination
    const totalPages = Math.ceil(filteredDonations.length / donationsPerPage)

    const startIndex = (donationCurrentPage - 1) * donationsPerPage

    const paginatedDonations = filteredDonations.slice(
        startIndex,
        startIndex + donationsPerPage
    )

    useEffect(() => {
        loadData()
    }, [])

    // const total = totalCollection

    // useEffect(() => {
    //     loadData()
    // }, [])

    return (
        <div className="min-h-screen bg-slate-50 text-slate-800">
            <header className="bg-orange-700 text-white px-5 py-5 shadow-md">
                <div className="max-w-7xl mx-auto flex justify-between items-center gap-3">
                    <div>
                        <p className="text-orange-100 text-sm">|| श्री स्वामी समर्थ ||</p>
                        <h1 className="text-xl md:text-2xl font-bold mt-1">
                            Shree Swami Samarth Datta Mandir
                        </h1>
                        <p className="text-orange-100 text-sm mt-1">Hinjewadi, Pune</p>
                    </div>
                    <button
                        onClick={onLogout}
                        className="border border-white/60 rounded-lg px-3 py-2 text-sm"
                    >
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
                    <div className="bg-red-50 text-red-700 p-3 rounded-lg mb-4">
                        {error}
                    </div>
                )}

                {message && (
                    <div className="bg-green-50 text-green-700 p-3 rounded-lg mb-4">
                        {message}
                    </div>
                )}

                <section className="bg-white border rounded-2xl p-5 mb-6 shadow-sm">
                    <div className="mb-4">
                        <p className="text-sm text-slate-500 font-medium">
                            CURRENT ACTIVE PROGRAM
                        </p>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mt-2">
                            <div>
                                <h2 className="text-xl font-bold text-slate-800">{program}</h2>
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
                        <button
                            type="button"
                            onClick={() => setShowProgramManagement(!showProgramManagement)}
                            className="w-full flex items-center justify-between py-2 text-left"
                        >
                            <div>
                                <h3 className="font-bold text-slate-800">Program Management</h3>
                                <p className="text-xs text-slate-500 mt-1">
                                    Create or activate temple programs ({programs.length})
                                </p>
                            </div>
                            <span className="text-xl text-slate-500">
                                {showProgramManagement ? '▲' : '▼'}
                            </span>
                        </button>

                        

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

                                <h4 className="font-semibold text-slate-700 mb-3">All Programs</h4>
                                <div className="space-y-3">
                                    {programs.map((item) => (
                                        <div
                                            key={item.id}
                                            className="border rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                        >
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

                                            {/* {item.is_active ? (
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
                                            )} */}


                                            {item.is_active ? (
                                                <span className="bg-green-100 text-green-700 px-3 py-2 rounded-lg text-sm font-semibold w-fit">
                                                    Active
                                                </span>
                                            ) : (
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        disabled={programSaving}
                                                        onClick={() => activateProgram(item.id)}
                                                        className="border border-orange-600 text-orange-700 hover:bg-orange-50 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-semibold w-fit"
                                                    >
                                                        Activate
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedProgramForDeletion(item)
                                                            setError('')
                                                            setMessage('')
                                                        }}
                                                        className="border border-red-600 text-red-700 hover:bg-red-50 px-4 py-2 rounded-lg text-sm font-semibold w-fit"
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            )}

                                        </div>
                                    ))}

                                    {programs.length === 0 && (
                                        <p className="text-sm text-slate-500">No programs found.</p>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                {/* <MahaprasadManagement /> */}
                <MahaprasadMenuSettings />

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
                                <input
                                    value={donorName}
                                    onChange={(e) => setDonorName(e.target.value)}
                                    className="w-full border rounded-lg px-4 py-3"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm mb-2">Mobile (Optional)</label>
                                <input
                                    value={mobile}
                                    onChange={(e) => setMobile(e.target.value)}
                                    className="w-full border rounded-lg px-4 py-3"
                                />
                            </div>
                            <div>
                                <label className="block text-sm mb-2">Donation Amount (₹)</label>
                                <input
                                    type="number"
                                    min="1"
                                    step="0.01"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    className="w-full border rounded-lg px-4 py-3"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm mb-2">Payment Mode</label>
                                <select
                                    value={paymentMode}
                                    onChange={(e) => setPaymentMode(e.target.value)}
                                    className="w-full border rounded-lg px-4 py-3 bg-white"
                                >
                                    <option>Cash</option>
                                    <option>Online</option>
                                </select>
                            </div>
                            <div className="flex items-end gap-3">
                                <button
                                    disabled={saving}
                                    className="bg-green-700 disabled:opacity-50 text-white px-5 py-3 rounded-lg font-semibold"
                                >
                                    {saving ? 'Saving...' : 'Save Donation'}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowForm(false)}
                                    className="border px-5 py-3 rounded-lg"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </section>
                )}

                <section className="bg-white rounded-2xl border shadow-sm overflow-hidden">
                    <div className="p-5 border-b">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <h2 className="text-lg font-bold text-slate-800">Recent Donations</h2>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">

                                {/* Search */}
                                <input
                                    type="text"
                                    placeholder="Search name, receipt or mobile..."
                                    value={donationSearch}
                                    onChange={(e) => {
                                        setDonationSearch(e.target.value)
                                        setDonationCurrentPage(1)
                                    }}
                                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                                />

                                {/* Program Filter */}
                                <select
                                    value={donationProgramFilter}
                                    onChange={(e) => {
                                        setDonationProgramFilter(e.target.value)
                                        setDonationCurrentPage(1)
                                    }}
                                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                                >
                                    <option value="All">All Programs</option>
                                    {programs.map((item) => (
                                        <option key={item.id} value={item.program_name}>
                                            {item.program_name}
                                        </option>
                                    ))}
                                </select>

                                {/* Payment Filter */}
                                <select
                                    value={donationPaymentFilter}
                                    onChange={(e) => {
                                        setDonationPaymentFilter(e.target.value)
                                        setDonationCurrentPage(1)
                                    }}
                                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                                >
                                    <option value="All">All Payment Modes</option>
                                    <option value="Cash">Cash</option>
                                    <option value="Online">Online</option>
                                </select>

                                {/* Status Filter */}
                                <select
                                    value={donationStatusFilter}
                                    onChange={(e) => {
                                        setDonationStatusFilter(e.target.value)
                                        setDonationCurrentPage(1)
                                    }}
                                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
                                >
                                    <option value="All">All Statuses</option>
                                    <option value="success">Success</option>
                                    <option value="pending">Pending</option>
                                    <option value="failed">Failed</option>
                                    <option value="voided">Voided</option>
                                </select>

                                {/* Start Date */}
                                <input
                                    type="date"
                                    value={donationStartDate}
                                    onChange={(e) => {
                                        setDonationStartDate(e.target.value)
                                        setDonationCurrentPage(1)
                                    }}
                                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                                    title="Start Date"
                                />

                                {/* End Date */}
                                <input
                                    type="date"
                                    value={donationEndDate}
                                    onChange={(e) => {
                                        setDonationEndDate(e.target.value)
                                        setDonationCurrentPage(1)
                                    }}
                                    className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
                                    title="End Date"
                                />

                                {/* Export */}
                                <button
                                    type="button"
                                    onClick={exportDonationReport}
                                    className="bg-green-700 hover:bg-green-800 text-white px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap"
                                >
                                    ↓ Export Excel
                                </button>
                            </div>

                        </div>

                        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 p-4 border-t">

                            <p className="text-sm text-slate-500">
                                Showing {filteredDonations.length === 0 ? 0 : startIndex + 1}
                                {' '}to{' '}
                                {Math.min(startIndex + donationsPerPage, filteredDonations.length)}
                                {' '}of {filteredDonations.length} donations
                            </p>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={donationCurrentPage === 1}
                                    onClick={() => setDonationCurrentPage((page) => page - 1)}
                                    className="px-4 py-2 border rounded-lg text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
                                >
                                    Previous
                                </button>

                                <span className="text-sm font-semibold text-slate-600">
                                    Page {donationCurrentPage} of {Math.max(totalPages, 1)}
                                </span>

                                <button
                                    type="button"
                                    disabled={donationCurrentPage >= totalPages}
                                    onClick={() => setDonationCurrentPage((page) => page + 1)}
                                    className="px-4 py-2 border rounded-lg text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50"
                                >
                                    Next
                                </button>
                            </div>
                        </div>

                        <p className="text-sm text-slate-400 mt-1">Donations saved in Supabase</p>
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
                                        <th className="p-4 text-center">Action</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {paginatedDonations.map((d) => (
                                        <tr key={d.id} className="border-t">
                                            <td className="p-4 font-medium">{d.receipt_number}</td>
                                            <td className="p-4">{d.donor_name}</td>
                                            <td className="p-4">{d.program_name}</td>
                                            <td className="p-4">{d.payment_mode}</td>

                                            <td className="p-4">
                                                {d.is_voided ? (
                                                    <span className="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold">
                                                        VOIDED
                                                    </span>
                                                ) : (
                                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${d.payment_status === 'success'
                                                        ? 'bg-green-100 text-green-700'
                                                        : d.payment_status === 'pending'
                                                            ? 'bg-yellow-100 text-yellow-700'
                                                            : 'bg-red-100 text-red-700'
                                                        }`}>
                                                        {d.payment_status.toUpperCase()}
                                                    </span>
                                                )}
                                            </td>

                                            <td className="p-4 text-right font-semibold">
                                                ₹{Number(d.amount).toLocaleString('en-IN')}
                                            </td>

                                            <td className="p-4 text-center">
                                                {!d.is_voided ? (
                                                    <button
                                                        onClick={() => setSelectedReceipt(d)}
                                                        className="text-orange-700 font-semibold hover:underline"
                                                    >
                                                        View / Print
                                                    </button>
                                                ) : (
                                                    <span className="text-red-600 text-xs font-bold">
                                                        VOIDED
                                                    </span>
                                                )}
                                            </td>

                                            <td className="p-4 text-center">
                                                {!d.is_voided ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setSelectedDonation(d)
                                                            setVoidReason('')
                                                            setError('')
                                                            setMessage('')
                                                        }}
                                                        className="text-red-600 font-semibold hover:underline whitespace-nowrap"
                                                    >
                                                        Void Donation
                                                    </button>
                                                ) : (
                                                    <span className="text-slate-400 text-xs font-semibold">
                                                        Already Voided
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>


                            </table>
                        </div>
                    )}
                </section>

                {showUpiQr && (
                    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl text-center">
                            <h2 className="text-xl font-bold text-gray-800 mb-2">UPI Payment</h2>
                            <p className="text-gray-600 mb-1">Shree Swami Samarth Datta Mandir</p>
                            <p className="text-2xl font-bold text-green-700 mb-4">
                                ₹{Number(amount).toFixed(2)}
                            </p>
                            <div className="flex justify-center mb-4">
                                <QRCodeSVG value={upiPaymentLink} size={220} level="H" />
                            </div>
                            <p className="text-sm text-gray-600 mb-2">
                                UPI ID: {import.meta.env.VITE_UPI_ID}
                            </p>
                            <p className="text-sm text-orange-700 font-medium mb-5">
                                Please check the actual payment in your UPI or bank app before confirming.
                            </p>
                            {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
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


                {selectedDonation && (
                    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
                        <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
                            <h2 className="text-xl font-bold text-red-700 mb-2">
                                Void Donation
                            </h2>

                            <p className="text-sm text-slate-600 mb-4">
                                This donation will be marked as void. It will remain in the
                                records for audit purposes and will be excluded from collection totals.
                            </p>

                            <div className="bg-slate-50 border rounded-lg p-4 mb-4 space-y-2 text-sm">
                                <p>
                                    <span className="text-slate-500">Receipt No.: </span>
                                    <strong>{selectedDonation.receipt_number || 'N/A'}</strong>
                                </p>
                                <p>
                                    <span className="text-slate-500">Donor: </span>
                                    <strong>{selectedDonation.donor_name}</strong>
                                </p>
                                <p>
                                    <span className="text-slate-500">Amount: </span>
                                    <strong>
                                        ₹{Number(selectedDonation.amount).toLocaleString('en-IN')}
                                    </strong>
                                </p>
                                <p>
                                    <span className="text-slate-500">Payment: </span>
                                    <strong>{selectedDonation.payment_mode}</strong>
                                </p>
                            </div>

                            <label className="block text-sm font-semibold text-slate-700 mb-2">
                                Reason for voiding
                            </label>

                            <textarea
                                value={voidReason}
                                onChange={(e) => setVoidReason(e.target.value)}
                                placeholder="Example: Duplicate donation entry"
                                rows={3}
                                className="w-full border rounded-lg px-3 py-3 mb-3"
                            />

                            {error && (
                                <p className="text-red-600 text-sm mb-3">{error}</p>
                            )}

                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    disabled={voiding}
                                    onClick={voidDonation}
                                    className="flex-1 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white py-3 rounded-lg font-semibold"
                                >
                                    {voiding ? 'Voiding...' : 'Confirm Void'}
                                </button>

                                <button
                                    type="button"
                                    disabled={voiding}
                                    onClick={() => {
                                        setSelectedDonation(null)
                                        setVoidReason('')
                                        setError('')
                                    }}
                                    className="border px-5 py-3 rounded-lg"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}



                {selectedReceipt && (
                    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 overflow-y-auto">
                        <div className="bg-white rounded-xl w-full max-w-md p-4 shadow-xl my-auto">

                            <div id="receipt-print" className="receipt-paper text-slate-900">

                                {/* Temple Header */}
                                <div className="text-center border-b border-dashed border-slate-400 pb-2">

                                    {/* <img
                                        src="/images/swami-logo.png"
                                        alt="Swami Samarth"
                                        className="w-[50mm] max-w-full h-auto mx-auto mb-1 object-contain"
                                    /> */}

                                    <p className="text-orange-700 text-lg font-bold">
                                        || श्री स्वामी समर्थ ||
                                    </p>

                                    <h2 className="text-sm font-bold mt-1 whitespace-nowrap">
                                        SHREE SWAMI SAMARTH DATTA MANDIR
                                    </h2>

                                    {/* <h2 className="text-xl font-bold mt-1">
                                        Shree Swami Samarth
                                    </h2>

                                    <h3 className="text-lg font-bold">
                                        Dutta Mandir
                                    </h3> */}

                                    <p className="text-sm">Hinjewadi, Pune</p>

                                    <p className="font-bold text-sm mt-2 tracking-wide">
                                        DONATION RECEIPT
                                    </p>
                                    {selectedReceipt.is_voided && (
                                        <p className="text-red-700 font-bold text-lg border-2 border-red-700 mt-2 py-1">
                                            VOIDED
                                        </p>
                                    )}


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

                {/* {selectedReceipt && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-xl w-full max-w-md p-5 shadow-xl my-auto">
            <div id="receipt-print" className="receipt-paper text-slate-900">
              <div className="text-center border-b-2 border-dashed border-slate-400 pb-4">
                <p className="text-orange-700 text-lg font-bold">
                  || श्री स्वामी समर्थ ||
                </p>
                <h2 className="text-xl font-bold mt-2">
                  Shree Swami Samarth Dutta Mandir
                </h2>
                <p className="text-sm">Hinjewadi, Pune</p>
                <h3 className="text-lg font-bold mt-4">DONATION RECEIPT</h3>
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
      )} */}


                {selectedProgramForDeletion && (() => {
                    const history = donations.filter(
                        (d) => d.program_name === selectedProgramForDeletion.program_name
                    )

                    const successful = history.filter(
                        (d) => d.payment_status === 'success' && !d.is_voided
                    )

                    const cash = successful
                        .filter((d) => d.payment_mode === 'Cash')
                        .reduce((sum, d) => sum + Number(d.amount), 0)

                    const online = successful
                        .filter((d) => d.payment_mode === 'Online')
                        .reduce((sum, d) => sum + Number(d.amount), 0)

                    const pending = history.filter(
                        (d) => d.payment_status === 'pending' && !d.is_voided
                    ).length

                    const failed = history.filter(
                        (d) => d.payment_status === 'failed' && !d.is_voided
                    ).length

                    const voided = history.filter((d) => d.is_voided).length

                    return (
                        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                            <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5">

                                <h2 className="text-xl font-bold text-slate-800">
                                    Delete Program Preview
                                </h2>

                                <p className="text-sm text-slate-500 mt-2">
                                    Review the donation history before deleting this program.
                                </p>

                                <div className="mt-4 bg-orange-50 border border-orange-200 rounded-xl p-4">
                                    <p className="text-sm text-orange-700">Program Name</p>
                                    <p className="text-lg font-bold text-slate-800">
                                        {selectedProgramForDeletion.program_name}
                                    </p>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                                    <div className="bg-slate-50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500">Total Records</p>
                                        <p className="text-xl font-bold">{history.length}</p>
                                    </div>

                                    <div className="bg-slate-50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500">Pending</p>
                                        <p className="text-xl font-bold">{pending}</p>
                                    </div>

                                    <div className="bg-slate-50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500">Failed</p>
                                        <p className="text-xl font-bold">{failed}</p>
                                    </div>

                                    <div className="bg-slate-50 rounded-xl p-3">
                                        <p className="text-xs text-slate-500">Voided</p>
                                        <p className="text-xl font-bold">{voided}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-3 gap-3 mt-4">
                                    <div>
                                        <p className="text-xs text-slate-500">Cash</p>
                                        <p className="font-bold text-slate-800">
                                            ₹{cash.toLocaleString('en-IN')}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Online</p>
                                        <p className="font-bold text-slate-800">
                                            ₹{online.toLocaleString('en-IN')}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Total Collection</p>
                                        <p className="font-bold text-green-700">
                                            ₹{(cash + online).toLocaleString('en-IN')}
                                        </p>
                                    </div>
                                </div>

                                <h3 className="font-semibold text-slate-800 mt-6 mb-2">
                                    Donation History
                                </h3>

                                <div className="border rounded-xl overflow-x-auto max-h-60 overflow-y-auto">
                                    <table className="w-full text-sm">
                                        <thead className="bg-slate-50 sticky top-0">
                                            <tr>
                                                <th className="p-2 text-left">Donor</th>
                                                <th className="p-2 text-left">Payment</th>
                                                <th className="p-2 text-left">Status</th>
                                                <th className="p-2 text-right">Amount</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {history.map((d) => (
                                                <tr key={d.id} className="border-t">
                                                    <td className="p-2">
                                                        {d.donor_name}
                                                    </td>
                                                    <td className="p-2">
                                                        {d.payment_mode}
                                                    </td>
                                                    <td className="p-2">
                                                        {d.is_voided ? 'Voided' : d.payment_status}
                                                    </td>
                                                    <td className="p-2 text-right">
                                                        ₹{Number(d.amount).toLocaleString('en-IN')}
                                                    </td>
                                                </tr>
                                            ))}

                                            {history.length === 0 && (
                                                <tr>
                                                    <td colSpan="4" className="p-4 text-center text-slate-500">
                                                        No donation history found.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                <p className="text-sm text-red-600 mt-4">
                                    Warning: This program will be hidden from the Admin Dashboard and reports.
                                    Its donation records will remain محفوظ in the database.
                                </p>

                                <div className="flex flex-col sm:flex-row justify-end gap-3 mt-5">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedProgramForDeletion(null)}
                                        disabled={deletingProgram}
                                        className="border border-slate-300 px-5 py-2 rounded-lg font-semibold text-slate-700"
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        type="button"
                                        onClick={deleteProgram}
                                        disabled={deletingProgram}
                                        className="bg-red-600 hover:bg-red-700 text-white px-5 py-2 rounded-lg font-semibold disabled:opacity-50"
                                    >
                                        {deletingProgram ? 'Deleting...' : 'Confirm Delete'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )
                })()}


            </main>
        </div>
    )

}

export default AdminDashboard