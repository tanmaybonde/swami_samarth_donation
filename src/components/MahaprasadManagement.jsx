
import { useEffect, useState } from 'react'
import { supabase } from '../supabase'

export default function MahaprasadManagement() {
    const [registrations, setRegistrations] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [selectedRegistration, setSelectedRegistration] = useState(null)
    const [selectedMaterials, setSelectedMaterials] = useState([])
    const [detailsLoading, setDetailsLoading] = useState(false)
    const [refreshing, setRefreshing] = useState(false)
    const [materialSummary, setMaterialSummary] = useState([])
    const [materialSummaryLoading, setMaterialSummaryLoading] = useState(false)
    const [paymentProofUrl, setPaymentProofUrl] = useState('')
    const [proofLoading, setProofLoading] = useState(false)
    const [proofError, setProofError] = useState('')
    const [searchTerm, setSearchTerm] = useState('')
    const [sevaFilter, setSevaFilter] = useState('All')

    const filteredRegistrations = registrations.filter((item) => {
        const search = searchTerm.toLowerCase().trim()

        const matchesSearch =
            item.full_name?.toLowerCase().includes(search) ||
            item.mobile?.toLowerCase().includes(search) ||
            item.reference_number?.toLowerCase().includes(search)

        const matchesSeva =
            sevaFilter === 'All' || item.seva_type === sevaFilter

        return matchesSearch && matchesSeva
    })

    const exportToExcel = () => {
        if (filteredRegistrations.length === 0) {
            alert('No registrations available to export.')
            return
        }

        const headers = [
            'Reference Number',
            'Full Name',
            'Mobile',
            'Address',
            'Mahaprasad Date',
            'Event Name',
            'Food Option',
            'Seva Type',
            'Seva Amount',
            'Materials Confirmed',
            'Materials Received',
            'Registration Date'
        ]

        const rows = filteredRegistrations.map((item) => [
            item.reference_number,
            item.full_name,
            item.mobile,
            item.address,
            item.mahaprasad_dates?.seva_date,
            item.mahaprasad_dates?.event_name,
            item.mahaprasad_food_options?.food_type,
            item.seva_type,
            item.seva_type === 'Financial'
                ? item.mahaprasad_food_options?.fixed_amount
                : '',
            item.materials_confirmed ? 'Yes' : 'No',
            item.materials_received ? 'Yes' : 'No',
            new Date(item.created_at).toLocaleString('en-IN')
        ])

        const csvContent = [
            headers,
            ...rows
        ].map(row =>
            row.map(value =>
                `"${String(value ?? '').replace(/"/g, '""')}"`
            ).join(',')
        ).join('\n')

        const blob = new Blob(['\uFEFF' + csvContent], {
            type: 'text/csv;charset=utf-8;'
        })

        const link = document.createElement('a')
        const url = URL.createObjectURL(blob)

        link.href = url
        link.download = `Mahaprasad_Registrations_${new Date().toISOString().slice(0, 10)}.csv`

        link.click()
        URL.revokeObjectURL(url)
    }

    useEffect(() => {
        fetchRegistrations()
    }, [])

    const viewDetails = async (item) => {
        setSelectedRegistration(item)
        setSelectedMaterials([])
        setPaymentProofUrl('')
        setProofError('')

        if (item.seva_type === 'Material') {
            setDetailsLoading(true)

            const { data, error } = await supabase
                .from('mahaprasad_materials')
                .select('material_name, quantity, unit')
                .eq('food_option_id', item.food_option_id)
                .order('display_order')

            if (error) {
                console.error('Material details error:', error)
            } else {
                setSelectedMaterials(data || [])
            }

            setDetailsLoading(false)
        }

        if (item.seva_type === 'Financial' && item.payment_proof_path) {
            setProofLoading(true)

            const { data, error } = await supabase.storage
                .from('mahaprasad-proofs')
                .createSignedUrl(item.payment_proof_path, 300)

            if (error) {
                console.error('Payment proof error:', error)
                setProofError('Unable to load payment screenshot.')
            } else {
                setPaymentProofUrl(data.signedUrl)
            }

            setProofLoading(false)
        }
    }

    const closeDetails = () => {
        setSelectedRegistration(null)
        setSelectedMaterials([])
        setPaymentProofUrl('')
        setProofLoading(false)
        setProofError('')
        setDetailsLoading(false)
    }

    const fetchMaterialSummary = async (registrationData) => {
        setMaterialSummaryLoading(true)

        try {
            const materialRegistrations = registrationData.filter(
                item => item.seva_type === 'Material' && item.food_option_id
            )

            if (materialRegistrations.length === 0) {
                setMaterialSummary([])
                return
            }

            // Count registrations for each food option
            const foodOptionCounts = {}

            materialRegistrations.forEach(item => {
                foodOptionCounts[item.food_option_id] =
                    (foodOptionCounts[item.food_option_id] || 0) + 1
            })

            const foodOptionIds = Object.keys(foodOptionCounts)

            const { data, error } = await supabase
                .from('mahaprasad_materials')
                .select('food_option_id, material_name, quantity, unit')
                .in('food_option_id', foodOptionIds)

            if (error) throw error

            const summary = {}

            data.forEach(material => {
                const key = `${material.material_name}-${material.unit}`

                const quantity = Number(material.quantity)
                const registrationCount =
                    foodOptionCounts[material.food_option_id] || 0

                if (!summary[key]) {
                    summary[key] = {
                        material_name: material.material_name,
                        unit: material.unit,
                        total_quantity: 0
                    }
                }

                if (Number.isFinite(quantity)) {
                    summary[key].total_quantity += quantity * registrationCount
                }
            })

            setMaterialSummary(Object.values(summary))
        } catch (error) {
            console.error('Material summary error:', error)
            setMaterialSummary([])
        } finally {
            setMaterialSummaryLoading(false)
        }
    }

    const fetchRegistrations = async (isRefresh = false) => {
        if (isRefresh) {
            setRefreshing(true)
        } else {
            setLoading(true)
        }

        setError('')

        const { data, error } = await supabase
            .from('mahaprasad_registrations')
            .select(`
            id,
            reference_number,
            food_option_id,
            full_name,
            mobile,
            address,
            seva_type,
            payment_proof_path,
            materials_confirmed,
            materials_received,
            created_at,
            mahaprasad_dates (
                seva_date,
                event_name
            ),
            mahaprasad_food_options (
                food_type,
                fixed_amount
            )
        `)
            .order('created_at', { ascending: false })

        if (error) {
            console.error('Mahaprasad fetch error:', error)
            setError('Unable to load registrations. Please check database permissions.')
        } else {
            setRegistrations(data || [])
        }

        setLoading(false)
        setRefreshing(false)
    }

    const totalRegistrations = registrations.length

    const financialCount = registrations.filter(
        item => item.seva_type === 'Financial'
    ).length

    const materialCount = registrations.filter(
        item => item.seva_type === 'Material'
    ).length

    const totalDevotees = totalRegistrations

    const stats = [
        {
            title: 'Total Registrations',
            value: totalRegistrations,
            icon: '👥',
            color: 'from-orange-500 to-orange-600',
        },
        {
            title: 'Total Devotees',
            value: totalDevotees,
            icon: '🙏',
            color: 'from-blue-500 to-blue-600',
        },
        {
            title: 'Financial Seva',
            value: financialCount,
            icon: '💛',
            color: 'from-emerald-500 to-emerald-600',
        },
        {
            title: 'Material Seva',
            value: materialCount,
            icon: '📦',
            color: 'from-purple-500 to-purple-600',
        },
    ]

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[300px]">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-10 w-10 border-4 border-orange-200 border-t-orange-600 mx-auto" />
                    <p className="mt-4 text-slate-500 font-medium">
                        Loading Mahaprasad details...
                    </p>
                </div>
            </div>
        )
    }

    return (
        <div className="space-y-6 pb-6">

            {/* Page Heading */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <p className="text-orange-600 font-semibold text-sm">
                        || श्री स्वामी समर्थ ||
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 mt-1">
                        Mahaprasad Management
                    </h1>
                    <p className="text-slate-500 mt-1">
                        Manage devotee registrations and seva details.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={exportToExcel}
                    disabled={filteredRegistrations.length === 0}
                    className="px-4 py-2.5 rounded-xl bg-green-50 text-green-700 font-semibold hover:bg-green-100 transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    ↓ Download Excel
                </button>

                <button
                    type="button"
                    onClick={() => fetchRegistrations(true)}
                    disabled={refreshing}
                    className="px-4 py-2.5 rounded-xl bg-orange-50 text-orange-700 font-semibold hover:bg-orange-100 transition disabled:opacity-60 disabled:cursor-not-allowed"
                >
                    {refreshing ? (
                        <span className="flex items-center gap-2">
                            <span className="animate-spin">↻</span>
                            Refreshing...
                        </span>
                    ) : (
                        '↻ Refresh Data'
                    )}
                </button>
            </div>

            {/* Error Message */}
            {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded-xl">
                    {error}
                </div>
            )}

            {/* Dashboard Statistics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {stats.map((stat) => (
                    <div
                        key={stat.title}
                        className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 hover:shadow-md transition"
                    >
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-sm font-medium text-slate-500">
                                    {stat.title}
                                </p>
                                <h2 className="text-3xl font-bold text-slate-800 mt-2">
                                    {stat.value}
                                </h2>
                            </div>

                            <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${stat.color} flex items-center justify-center text-2xl shadow-sm`}>
                                {stat.icon}
                            </div>
                        </div>
                    </div>
                ))}
            </div>



            {/* Devotee Registration Management */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">

                {/* Section Heading */}
                <div className="p-5 sm:p-6 border-b border-slate-100">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-bold text-slate-800">
                                Devotee Registrations
                            </h2>
                            <p className="text-sm text-slate-500 mt-1">
                                View and manage all Mahaprasad registrations.
                            </p>
                        </div>

                        <span className="bg-orange-50 text-orange-700 px-4 py-2 rounded-xl text-sm font-semibold">
                            {filteredRegistrations.length} Records
                        </span>
                    </div>

                    {/* Search and Filter */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search name, mobile or reference number..."
                            className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-400"
                        />

                        <select
                            value={sevaFilter}
                            onChange={(e) => setSevaFilter(e.target.value)}
                            className="w-full border border-slate-200 rounded-xl px-4 py-3 text-sm bg-white outline-none focus:ring-2 focus:ring-orange-200"
                        >
                            <option value="All">All Seva Types</option>
                            <option value="Financial">Financial Seva</option>
                            <option value="Material">Material Seva</option>
                        </select>
                    </div>
                </div>

                {/* Registration Table */}
                {filteredRegistrations.length === 0 ? (
                    <div className="p-10 text-center">
                        <div className="text-4xl mb-3">🙏</div>
                        <h3 className="font-semibold text-slate-700">
                            No registrations found
                        </h3>
                        <p className="text-sm text-slate-500 mt-1">
                            Try changing your search or filter.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 text-slate-500">
                                <tr>
                                    <th className="px-5 py-4 font-semibold">Devotee</th>
                                    <th className="px-5 py-4 font-semibold">Reference</th>
                                    <th className="px-5 py-4 font-semibold">Mahaprasad Date</th>
                                    <th className="px-5 py-4 font-semibold">Food Option</th>
                                    <th className="px-5 py-4 font-semibold">Seva Type</th>
                                    <th className="px-5 py-4 font-semibold">Registered On</th>
                                    <th className="px-5 py-4 font-semibold text-center">Action</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {filteredRegistrations.map((item) => (
                                    <tr
                                        key={item.id}
                                        className="hover:bg-orange-50/40 transition"
                                    >
                                        <td className="px-5 py-4">
                                            <p className="font-semibold text-slate-800">
                                                {item.full_name}
                                            </p>
                                            <p className="text-xs text-slate-500 mt-1">
                                                {item.mobile}
                                            </p>
                                        </td>

                                        <td className="px-5 py-4 font-medium text-slate-600">
                                            {item.reference_number}
                                        </td>

                                        <td className="px-5 py-4 text-slate-600">
                                            {item.mahaprasad_dates?.seva_date
                                                ? new Date(
                                                    `${item.mahaprasad_dates.seva_date}T00:00:00`
                                                ).toLocaleDateString('en-IN')
                                                : '—'}
                                        </td>

                                        <td className="px-5 py-4 text-slate-600">
                                            {item.mahaprasad_food_options?.food_type || '—'}
                                        </td>

                                        <td className="px-5 py-4">
                                            <span className={`px-3 py-1.5 rounded-full text-xs font-semibold ${item.seva_type === 'Financial'
                                                ? 'bg-emerald-50 text-emerald-700'
                                                : 'bg-purple-50 text-purple-700'
                                                }`}>
                                                {item.seva_type}
                                            </span>
                                        </td>

                                        <td className="px-5 py-4 text-slate-500">
                                            {new Date(item.created_at).toLocaleDateString('en-IN')}
                                        </td>
                                        <td className="px-5 py-4 text-center">
                                            <button
                                                type="button"
                                                onClick={() => viewDetails(item)}
                                                className="px-4 py-2 rounded-lg bg-orange-50 text-orange-700 font-semibold hover:bg-orange-100 transition"
                                            >
                                                View Details
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>


            {/* Registration Details Popup */}
            {selectedRegistration && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-5">
                    <div className="bg-white w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl shadow-2xl">

                        {/* Popup Header */}
                        <div className="sticky top-0 bg-white border-b border-slate-100 p-5 flex items-center justify-between z-10">
                            <div>
                                <p className="text-orange-600 text-xs font-semibold">
                                    || श्री स्वामी समर्थ ||
                                </p>
                                <h2 className="text-xl font-bold text-slate-800 mt-1">
                                    Registration Details
                                </h2>
                            </div>

                            <button
                                type="button"
                                onClick={closeDetails}
                                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 text-xl"
                            >
                                ×
                            </button>
                        </div>

                        {/* Popup Content */}
                        <div className="p-5 space-y-5">

                            {/* Reference Number */}
                            <div className="bg-orange-50 rounded-xl p-4">
                                <p className="text-xs text-orange-600 font-semibold">
                                    REGISTRATION REFERENCE
                                </p>
                                <p className="text-lg font-bold text-orange-800 mt-1">
                                    {selectedRegistration.reference_number}
                                </p>
                            </div>

                            {/* Devotee Information */}
                            <div>
                                <h3 className="font-bold text-slate-800 mb-3">
                                    Devotee Information
                                </h3>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <p className="text-xs text-slate-500">Full Name</p>
                                        <p className="font-semibold text-slate-800">
                                            {selectedRegistration.full_name}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Mobile Number</p>
                                        <p className="font-semibold text-slate-800">
                                            {selectedRegistration.mobile}
                                        </p>
                                    </div>

                                    <div className="sm:col-span-2">
                                        <p className="text-xs text-slate-500">Address</p>
                                        <p className="font-semibold text-slate-800">
                                            {selectedRegistration.address || 'Not provided'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="border-t border-slate-100" />

                            {/* Mahaprasad Information */}
                            <div>
                                <h3 className="font-bold text-slate-800 mb-3">
                                    Mahaprasad Information
                                </h3>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <p className="text-xs text-slate-500">Mahaprasad Date</p>
                                        <p className="font-semibold text-slate-800">
                                            {selectedRegistration.mahaprasad_dates?.seva_date
                                                ? new Date(
                                                    `${selectedRegistration.mahaprasad_dates.seva_date}T00:00:00`
                                                ).toLocaleDateString('en-IN')
                                                : '—'}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Food Option</p>
                                        <p className="font-semibold text-slate-800">
                                            {selectedRegistration.mahaprasad_food_options?.food_type || '—'}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Seva Type</p>
                                        <span className={`inline-block mt-1 px-3 py-1 rounded-full text-xs font-semibold ${selectedRegistration.seva_type === 'Financial'
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : 'bg-purple-50 text-purple-700'
                                            }`}>
                                            {selectedRegistration.seva_type}
                                        </span>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">Registration Date</p>
                                        <p className="font-semibold text-slate-800">
                                            {new Date(selectedRegistration.created_at).toLocaleDateString('en-IN')}
                                        </p>
                                    </div>

                                    {selectedRegistration.seva_type === 'Financial' && (
                                        <div>
                                            <p className="text-xs text-slate-500">Seva Amount</p>
                                            <p className="font-bold text-emerald-700">
                                                ₹{Number(
                                                    selectedRegistration.mahaprasad_food_options?.fixed_amount || 0
                                                ).toLocaleString('en-IN')}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Financial Payment Proof */}
                            {selectedRegistration.seva_type === 'Financial' && (
                                <>
                                    <div className="border-t border-slate-100" />

                                    <div>
                                        <h3 className="font-bold text-slate-800 mb-3">
                                            Payment Screenshot
                                        </h3>

                                        {proofLoading ? (
                                            <p className="text-sm text-slate-500">
                                                Loading payment screenshot...
                                            </p>
                                        ) : proofError ? (
                                            <p className="text-sm text-red-600">
                                                {proofError}
                                            </p>
                                        ) : paymentProofUrl ? (
                                            <div className="space-y-3">
                                                <div className="border border-slate-200 rounded-xl p-2 bg-slate-50">
                                                    <a
                                                        href={paymentProofUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="block"
                                                    >
                                                        <img
                                                            src={paymentProofUrl}
                                                            alt="Devotee payment proof"
                                                            className="w-full max-h-[450px] object-contain rounded-lg"
                                                        />
                                                    </a>
                                                </div>

                                                <div className="flex flex-wrap gap-3">
                                                    <a
                                                        href={paymentProofUrl}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="px-4 py-2 rounded-lg bg-orange-50 text-orange-700 font-semibold hover:bg-orange-100 transition"
                                                    >
                                                        View Full Screenshot ↗
                                                    </a>

                                                    <a
                                                        href={paymentProofUrl}
                                                        download="mahaprasad-payment-proof"
                                                        className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 transition"
                                                    >
                                                        Download Screenshot ↓
                                                    </a>
                                                </div>
                                            </div>
                                        ) : (
                                            <p className="text-sm text-slate-500 bg-slate-50 p-4 rounded-xl">
                                                No payment screenshot uploaded for this registration.
                                            </p>
                                        )}
                                    </div>
                                </>
                            )}

                            {/* Material Seva Details */}
                            {selectedRegistration.seva_type === 'Material' && (
                                <>
                                    <div className="border-t border-slate-100" />

                                    <div>
                                        <h3 className="font-bold text-slate-800 mb-3">
                                            📦 Material Seva Details
                                        </h3>

                                        {detailsLoading ? (
                                            <p className="text-sm text-slate-500">
                                                Loading material details...
                                            </p>
                                        ) : selectedMaterials.length > 0 ? (
                                            <div className="border border-slate-100 rounded-xl overflow-hidden">
                                                {selectedMaterials.map((material, index) => (
                                                    <div
                                                        key={index}
                                                        className="flex justify-between items-center p-3 border-b last:border-b-0 border-slate-100"
                                                    >
                                                        <span className="font-medium text-slate-700">
                                                            {material.material_name}
                                                        </span>
                                                        <span className="font-semibold text-slate-800">
                                                            {material.quantity} {material.unit}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <p className="text-sm text-slate-500">
                                                No material details available.
                                            </p>
                                        )}

                                        <div className="mt-4 bg-purple-50 rounded-xl p-4">
                                            <p className="text-sm text-purple-800">
                                                <strong>Materials Confirmed:</strong>{' '}
                                                {selectedRegistration.materials_confirmed ? 'Yes' : 'No'}
                                            </p>
                                            <p className="text-sm text-purple-800 mt-2">
                                                <strong>Materials Received:</strong>{' '}
                                                {selectedRegistration.materials_received ? 'Yes' : 'No'}
                                            </p>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Popup Footer */}
                        <div className="border-t border-slate-100 p-4 flex justify-end">
                            <button
                                type="button"
                                onClick={closeDetails}
                                className="px-6 py-2.5 bg-[#8b3329] text-white rounded-xl font-semibold hover:bg-[#702b24] transition"
                            >
                                Close Details
                            </button>
                        </div>

                    </div>
                </div>
            )}


        </div>
    )
}
