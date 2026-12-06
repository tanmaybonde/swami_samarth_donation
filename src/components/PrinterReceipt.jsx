function PrinterReceipt({ receipt, amountInWords, receiptRef }) {
    if (!receipt) return null

    const rowStyle = {
        display: 'grid',
        gridTemplateColumns: '40% 60%',
        gap: '2px',
        marginBottom: '3px',
        fontSize: '10px',
        lineHeight: '1.2',
    }

    const labelStyle = {
        textAlign: 'left',
        fontWeight: 500,
    }

    const valueStyle = {
        textAlign: 'right',
        fontWeight: 700,
        overflowWrap: 'anywhere',
    }

    return (
        <div
            ref={receiptRef}
            style={{
                width: '54mm',
                boxSizing: 'border-box',
                padding: '2mm',
                background: '#ffffff',
                color: '#111111',
                fontFamily: 'Arial, Noto Sans Devanagari, sans-serif',
                fontSize: '10px',
                lineHeight: 1.3,
                textAlign: 'center',
            }}
        >
            {/* Temple Header */}
            <div
                style={{
                    borderBottom: '1px dashed #555',
                    paddingBottom: '4px',
                }}
            >
                <div
                    style={{
                        color: '#a34b20',
                        fontSize: '16px',
                        fontWeight: 800,
                        marginBottom: '2px',
                    }}
                >
                    || श्री स्वामी समर्थ ||
                </div>

                <div
                    style={{
                        fontSize: '12px',
                        fontWeight: 800,
                        lineHeight: 1.3,
                    }}
                >
                    SHREE SWAMI SAMARTH DATTA MANDIR
                </div>

                <div style={{ fontSize: '10px', marginTop: '3px' }}>
                    Hinjewadi, Pune
                </div>

                <div
                    style={{
                        fontSize: '11px',
                        fontWeight: 800,
                        marginTop: '5px',
                    }}
                >
                    DONATION RECEIPT
                </div>

                <div style={{ fontSize: '10px', fontWeight: 700, marginTop: '4px' }}>
                    {receipt.program_name}
                </div>

                {/* Registration Number - Right Aligned */}
                <div
                    style={{
                        textAlign: 'right',
                        fontSize: '8px',
                        fontWeight: 600,
                        marginTop: '3px',
                    }}
                >
                    Reg. No. Pune /0001500/2023
                </div>
            </div>

            {/* Receipt Information */}
            <div style={{ padding: '5px 0 3px' }}>
                <div style={rowStyle}>
                    <span style={labelStyle}>Receipt No.</span>
                    <span style={valueStyle}>{receipt.receipt_number}</span>
                </div>

                <div style={rowStyle}>
                    <span style={labelStyle}>Date & Time</span>
                    <span style={valueStyle}>
                        {new Date(receipt.created_at).toLocaleString('en-IN')}
                    </span>
                </div>

                <div
                    style={{
                        borderTop: '1px dashed #888',
                        paddingTop: '4px',
                        marginTop: '3px',
                    }}
                >
                    <div style={rowStyle}>
                        <span style={labelStyle}>Donor Name</span>
                        <span style={valueStyle}>{receipt.donor_name}</span>
                    </div>

                    {receipt.mobile && (
                        <div style={rowStyle}>
                            <span style={labelStyle}>Mobile</span>
                            <span style={valueStyle}>{receipt.mobile}</span>
                        </div>
                    )}

                    <div style={rowStyle}>
                        <span style={labelStyle}>Payment Mode</span>
                        <span style={valueStyle}>{receipt.payment_mode}</span>
                    </div>

                    <div style={rowStyle}>
                        <span style={labelStyle}>Payment Status</span>
                        <span style={valueStyle}>
                            {receipt.payment_status.toUpperCase()}
                        </span>
                    </div>
                </div>
            </div>

            {/* Donation Amount */}
            <div
                style={{
                    borderTop: '2px dashed #555',
                    borderBottom: '2px dashed #555',
                   padding: '5px 3px',
                    textAlign: 'center',
                }}
            >
                <div style={{ fontSize: '11px', fontWeight: 800 }}>
                    DONATION AMOUNT
                </div>

                <div
                    style={{
                        fontSize: '22px',
                        fontWeight: 800,
                        marginTop: '3px',
                    }}
                >
                    ₹{Number(receipt.amount).toLocaleString('en-IN')}
                </div>

                <div
                    style={{
                        fontSize: '9px',
                        marginTop: '3px',
                        overflowWrap: 'anywhere',
                    }}
                >
                    {amountInWords(receipt.amount)}
                </div>
            </div>

            {/* Footer */}
            <div style={{ textAlign: 'center', paddingTop: '6px' }}>
                <div style={{ fontSize: '11px' }}>धन्यवाद! 🙏</div>

                <div style={{ fontSize: '11px', fontWeight: 800, marginTop: '3px' }}>
                    ॥ श्री गुरुदेव दत्त ॥
                </div>
            </div>
        </div>
    )
}

export default PrinterReceipt
