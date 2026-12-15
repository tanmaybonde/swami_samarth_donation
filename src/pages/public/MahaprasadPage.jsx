
import { useEffect, useState } from "react";
import { supabase } from "../../supabase";
import "./MahaprasadPage.css";
import { QRCodeSVG } from "qrcode.react";
import jsPDF from "jspdf";
import html2pdf from "html2pdf.js";
import html2canvas from "html2canvas";
import "@fontsource/noto-sans-devanagari/400.css";
import "@fontsource/noto-sans-devanagari/700.css";

export default function MahaprasadPage() {
    const today = new Date();

    const [currentMonth, setCurrentMonth] = useState(
        new Date(today.getFullYear(), today.getMonth(), 1)
    );
    const [dates, setDates] = useState([]);
    const [selectedDate, setSelectedDate] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [foodOptions, setFoodOptions] = useState([]);
    const [loadingFoodOptions, setLoadingFoodOptions] = useState(false);
    const [foodError, setFoodError] = useState("");
    const [selectedFood, setSelectedFood] = useState(null);
    const [foodMaterials, setFoodMaterials] = useState([]);
    const [showAllMaterials, setShowAllMaterials] = useState(false);
    const [loadingMaterials, setLoadingMaterials] = useState(false);
    const [materialsError, setMaterialsError] = useState("");
    const [fullName, setFullName] = useState("");
    const [mobile, setMobile] = useState("");
    const [address, setAddress] = useState("");
    const [bookingStep, setBookingStep] = useState(1);
    const [paymentProof, setPaymentProof] = useState(null);
    const [paymentProofError, setPaymentProofError] = useState("");
    const [selectedSeva, setSelectedSeva] = useState("");
    const [materialsConfirmed, setMaterialsConfirmed] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [materialRegistrationSuccess, setMaterialRegistrationSuccess] = useState("");
    const [registrationSuccess, setRegistrationSuccess] = useState("");
    const [showDevoteeModal, setShowDevoteeModal] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);

    useEffect(() => {
        loadCalendar();
    }, []);


    // Automatically refresh calendar availability every 15 seconds
    useEffect(() => {
        const refreshInterval = setInterval(() => {
            if (bookingStep === 1 && !selectedDate) {
                loadCalendar();
            }
        }, 15000);

        return () => clearInterval(refreshInterval);
    }, [bookingStep, selectedDate, currentMonth]);


    useEffect(() => {
        if (!selectedDate) {
            setFoodOptions([]);
            setSelectedFood(null);
            setSelectedSeva("");
            setMaterialsConfirmed(false);
            return;
        }

        loadFoodOptions();
    }, [selectedDate]);
    
    // Automatically refresh food options when admin changes templates or options
    useEffect(() => {
        if (!selectedDate?.mahaprasad_date_id) return;

        const refreshFoodOptions = async () => {
            // Refresh calendar first so database synchronization runs
            await loadCalendar();

            // Then fetch the latest food options
            await loadFoodOptions();
        };

        const channel = supabase
            .channel(`mahaprasad-live-${selectedDate.mahaprasad_date_id}`)
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "mahaprasad_food_options",
                    filter: `mahaprasad_date_id=eq.${selectedDate.mahaprasad_date_id}`,
                },
                () => {
                    loadFoodOptions();
                }
            )
            .on(
                "postgres_changes",
                {
                    event: "*",
                    schema: "public",
                    table: "mahaprasad_food_templates",
                },
                () => {
                    refreshFoodOptions();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [selectedDate]);

    useEffect(() => {
        if (!selectedFood) {
            setFoodMaterials([]);
            setMaterialsConfirmed(false);
            return;
        }

        loadFoodMaterials();
    }, [selectedFood]);

    // Automatically open devotee details when reaching registration
    useEffect(() => {
        const detailsValid =
            fullName.trim() !== "" &&
            /^[6-9]\d{9}$/.test(mobile);

        if (
            bookingStep === 4 &&
            selectedFood &&
            selectedSeva &&
            !detailsValid
        ) {
            setShowDevoteeModal(true);
        }
    }, [bookingStep, selectedFood, selectedSeva, fullName, mobile]);

    async function loadFoodMaterials() {
        setLoadingMaterials(true);
        setMaterialsError("");
        setFoodMaterials([]);

        const { data, error } = await supabase
            .from("mahaprasad_materials")
            .select("id, material_name, quantity, unit")
            .eq("food_option_id", selectedFood.id)
            .order("display_order");

        if (error) {
            setMaterialsError(error.message);
        } else {
            setFoodMaterials(data || []);
        }

        setLoadingMaterials(false);
    }


    async function submitMaterialSeva() {
        if (!validateDevoteeDetails()) return;

        if (!selectedDate || !selectedFood) {
            alert("Please select a date and food option.");
            return;
        }

        if (!materialsConfirmed) {
            alert("Please confirm that you will arrange all the required materials.");
            return;
        }

        setIsSubmitting(true);
        setMaterialRegistrationSuccess("");

        try {
            const { data, error } = await supabase.rpc(
                "register_mahaprasad_seva",
                {
                    p_full_name: fullName.trim(),
                    p_mobile: mobile,
                    p_mahaprasad_date_id: selectedDate.mahaprasad_date_id,
                    p_food_option_id: selectedFood.id,
                    p_seva_type: "Material",
                    p_payment_proof_path: null,
                    p_materials_confirmed: true,
                }
            );

            if (error) throw error;

            setMaterialRegistrationSuccess(data);
            setBookingStep(5);

            // Refresh calendar after successful booking
            await loadCalendar();
        } catch (error) {
            console.error("Material Seva registration error:", error);
            alert(error.message || "Registration failed. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    }


    async function loadFoodOptions() {
        if (!selectedDate?.mahaprasad_date_id) return;

        setLoadingFoodOptions(true);
        setFoodError("");

        const { data, error } = await supabase
            .from("mahaprasad_food_options")
            .select("id, food_type, fixed_amount")
            .eq("mahaprasad_date_id", selectedDate.mahaprasad_date_id)
            .eq("is_enabled", true)
            .order("food_type");

        if (error) {
            setFoodError(error.message);
        } else {
            const updatedOptions = data || [];

            setFoodOptions(updatedOptions);

            setSelectedFood((currentSelected) => {
                if (!currentSelected) return null;

                return updatedOptions.find(
                    (food) => food.id === currentSelected.id
                ) || null;
            });
        }

        setLoadingFoodOptions(false);
    }

    async function loadCalendar() {
        setLoading(true);
        setError("");

        const { data, error } = await supabase.rpc(
            "get_mahaprasad_calendar"
        );

        if (error) {
            setError(error.message);
        } else {
            setDates(data || []);
        }

        setLoading(false);
    }


    async function submitFinancialSeva() {
        if (!validateDevoteeDetails()) return;

        if (!selectedDate || !selectedFood) {
            alert("Please select a date and food option.");
            return;
        }

        if (!paymentProof) {
            setPaymentProofError("Please upload your payment screenshot.");
            return;
        }

        if (paymentProof.size > 5 * 1024 * 1024) {
            setPaymentProofError("File size must not exceed 5 MB.");
            return;
        }

        const extension = paymentProof.name.split(".").pop().toLowerCase();

        if (!["jpg", "jpeg", "png", "webp"].includes(extension)) {
            setPaymentProofError("Please upload a JPG, PNG or WEBP image.");
            return;
        }

        setIsSubmitting(true);
        setPaymentProofError("");
        setRegistrationSuccess("");

        try {
            // Upload payment screenshot
            const uniqueFileName = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
            const proofPath = `pending/${uniqueFileName}.${extension}`;

            const { error: uploadError } = await supabase.storage
                .from("mahaprasad-proofs")
                .upload(proofPath, paymentProof, {
                    contentType: paymentProof.type,
                    upsert: false,
                });

            if (uploadError) throw uploadError;

            // Register Mahaprasad Seva
            const { data, error: registrationError } = await supabase.rpc(
                "register_mahaprasad_seva",
                {
                    p_full_name: fullName.trim(),
                    p_mobile: mobile,
                    p_mahaprasad_date_id: selectedDate.mahaprasad_date_id,
                    p_food_option_id: selectedFood.id,
                    p_seva_type: "Financial",
                    p_payment_proof_path: proofPath,
                    p_materials_confirmed: false,
                }
            );

            if (registrationError) throw registrationError;

            setRegistrationSuccess(data);
            setShowPaymentModal(false);
            setBookingStep(5);
            await loadCalendar();
        } catch (error) {
            console.error("Mahaprasad registration error:", error);
            alert(error.message || "Registration failed. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    }


    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const monthName = currentMonth.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
    });

    function getDateInfo(day) {
        const dateString = [
            year,
            String(month + 1).padStart(2, "0"),
            String(day).padStart(2, "0"),
        ].join("-");

        return dates.find((item) => item.seva_date === dateString);
    }

    function validateDevoteeDetails() {
        if (!fullName.trim()) {
            alert("Please enter your full name.");
            return false;
        }

        if (!/^[6-9]\d{9}$/.test(mobile)) {
            alert("Please enter a valid 10-digit Indian mobile number.");
            return false;
        }

        return true;
    }

    function changeMonth(amount) {
        setCurrentMonth(new Date(year, month + amount, 1));
        setSelectedDate(null);
    }

    function goToNextStep() {
        if (bookingStep === 1 && !selectedDate) {
            alert("Please select a Mahaprasad date.");
            return;
        }

        if (bookingStep === 2 && !selectedFood) {
            alert("Please select a food option.");
            return;
        }

        if (bookingStep === 3 && !selectedSeva) {
            alert("Please select a Seva type.");
            return;
        }

        setBookingStep((step) => Math.min(step + 1, 4));
    }

    function goToPreviousStep() {
        setBookingStep((step) => Math.max(step - 1, 1));
    }

    function selectDate(info) {
        if (!info?.is_available) return;
        setSelectedDate(info);
    }

    function formatDate(dateString) {
        return new Date(`${dateString}T00:00:00`).toLocaleDateString(
            "en-IN",
            {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
            }
        );
    }


    async function downloadMaterialSevaPDF() {
        if (!materialRegistrationSuccess || !selectedFood || !selectedDate) {
            alert("Registration details are not available.");
            return;
        }

        if (loadingMaterials) {
            alert("Please wait while the ingredient list loads.");
            return;
        }

        if (foodMaterials.length === 0) {
            alert("No ingredients are available to include in the receipt.");
            return;
        }

        const escapeHTML = (value) =>
            String(value ?? "").replace(/[&<>"']/g, (char) => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
            })[char]);

        const formattedDate = new Date(
            `${selectedDate.seva_date}T00:00:00`
        ).toLocaleDateString("mr-IN", {
            day: "2-digit",
            month: "long",
            year: "numeric",
        });

        const materialRows = foodMaterials.map((material, index) => `
        <tr>
            <td>${index + 1}</td>
            <td>${escapeHTML(material.material_name)}</td>
            <td>${escapeHTML(material.quantity)} ${escapeHTML(material.unit)}</td>
        </tr>
    `).join("");

        const receipt = document.createElement("div");

        receipt.style.cssText = `
    position: fixed;
    left: 0;
    top: 0;
    width: 794px;
    background: #fffaf3;
    color: #38291e;
    font-family: "Noto Sans Devanagari", sans-serif;
    box-sizing: border-box;
    z-index: 99999;
    pointer-events: none;
`;

        receipt.innerHTML = `
        <div style="
            padding: 34px;
            background: #fffaf3;
            border: 3px solid #c46b25;
            box-sizing: border-box;
        ">

            <!-- Mandir Header -->
            <div style="
                background: #a94f18;
                color: white;
                text-align: center;
                padding: 25px 15px;
                border-radius: 12px;
            ">
                <div style="font-size: 21px; font-weight: 700;">
                    ॥ श्री स्वामी समर्थ ॥
                </div>

                <div style="font-size: 27px; font-weight: 700; margin-top: 10px;">
                    श्री स्वामी समर्थ दत्त मंदिर
                </div>

                <div style="font-size: 16px; margin-top: 5px;">
                    हिंजवडी, पुणे
                </div>
            </div>

            <!-- Receipt Title -->
            <div style="text-align: center; padding: 25px 0 18px;">
                <div style="
                    font-size: 24px;
                    color: #a94f18;
                    font-weight: 700;
                ">
                    महाप्रसाद साहित्य सेवा पावती
                </div>

                <div style="font-size: 14px; color: #806b5b; margin-top: 6px;">
                    नोंदणीची अधिकृत पावती
                </div>
            </div>

            <!-- Reference Number -->
            <div style="
                background: #fcebd9;
                border: 1px solid #e7bd91;
                border-radius: 8px;
                padding: 13px;
                text-align: center;
                font-size: 17px;
                font-weight: 700;
            ">
                नोंदणी क्रमांक:
                ${escapeHTML(materialRegistrationSuccess)}
            </div>

            <!-- Devotee Details -->
            <div style="margin-top: 25px;">
                <div style="
                    color: #a94f18;
                    font-size: 19px;
                    font-weight: 700;
                    border-bottom: 2px solid #e5c5a5;
                    padding-bottom: 8px;
                ">
                    भक्ताची माहिती
                </div>

                <table style="
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 12px;
                    font-size: 16px;
                ">
                    <tr>
                        <td style="padding: 9px; font-weight: 700; width: 32%;">
                            भक्ताचे नाव
                        </td>
                        <td style="padding: 9px;">
                            ${escapeHTML(fullName)}
                        </td>
                    </tr>
                    <tr style="background: #fff1e3;">
                        <td style="padding: 9px; font-weight: 700;">
                            मोबाईल क्रमांक
                        </td>
                        <td style="padding: 9px;">
                            ${escapeHTML(mobile)}
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 9px; font-weight: 700;">
                            महाप्रसाद दिनांक
                        </td>
                        <td style="padding: 9px;">
                            ${escapeHTML(formattedDate)}
                        </td>
                    </tr>
                    <tr style="background: #fff1e3;">
                        <td style="padding: 9px; font-weight: 700;">
                            महाप्रसादाचा प्रकार
                        </td>
                        <td style="padding: 9px;">
                            ${escapeHTML(selectedFood.food_type)}
                        </td>
                    </tr>
                </table>
            </div>

            <!-- Materials -->
            <div style="margin-top: 25px;">
                <div style="
                    color: #a94f18;
                    font-size: 19px;
                    font-weight: 700;
                    border-bottom: 2px solid #e5c5a5;
                    padding-bottom: 8px;
                ">
                    आवश्यक साहित्याची यादी
                </div>

                <table style="
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 12px;
                    font-size: 15px;
                ">
                    <thead>
                        <tr style="background: #a94f18; color: white;">
                            <th style="padding: 12px; text-align: center; width: 12%;">
                                अ. क्र.
                            </th>
                            <th style="padding: 12px; text-align: left;">
                                साहित्याचे नाव
                            </th>
                            <th style="padding: 12px; text-align: center; width: 25%;">
                                आवश्यक प्रमाण
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        ${materialRows}
                    </tbody>
                </table>
            </div>

            <!-- Mandatory Sharing Instructions -->
            <div style="
                margin-top: 28px;
                padding: 20px;
                background: #fff0df;
                border: 2px solid #c46b25;
                border-radius: 10px;
            ">
                <div style="
                    color: #a13f12;
                    font-size: 20px;
                    font-weight: 700;
                    text-align: center;
                    margin-bottom: 12px;
                ">
                    महत्त्वाची सूचना
                </div>

                <div style="font-size: 15px; line-height: 1.9;">
                    आपली महाप्रसाद सेवा नोंदणी पूर्ण झाल्यानंतर कृपया
                    खालील दोन्ही गोष्टी पाठवणे अनिवार्य आहे:
                    <br/>
                    १. ही महाप्रसाद नोंदणी पावती.
                    <br/>
                    २. देणगी / पेमेंट केल्याचा स्क्रीनशॉट.
                </div>

                <div style="
                    margin-top: 18px;
                    background: #a94f18;
                    color: white;
                    border-radius: 7px;
                    padding: 14px;
                    text-align: center;
                ">
                    <div style="font-size: 15px; font-weight: 700;">
                        १. मंदिराचा अधिकृत WhatsApp क्रमांक
                    </div>
                    <div style="font-size: 25px; font-weight: 700; margin-top: 5px;">
                        7276322376
                    </div>
                    <div style="font-size: 13px; margin-top: 5px;">
                        या क्रमांकावर पाठवणे अनिवार्य आहे.
                    </div>
                </div>

                <div style="
                    margin-top: 18px;
                    font-size: 16px;
                    font-weight: 700;
                    color: #a94f18;
                ">
                    २. खालीलपैकी कोणत्याही एका संपर्क व्यक्तीला पाठवणे अनिवार्य आहे:
                </div>

                <div style="
                    margin-top: 10px;
                    font-size: 15px;
                    line-height: 2;
                ">
                    • मोहन वाकळे – 9604134243
                    <br/>
                    • निखिल सागर – 8208027040
                    <br/>
                    • निखिल शिखळपुरे – 9356008769
                </div>

                <div style="
                    margin-top: 14px;
                    padding: 11px;
                    background: #f7dfc7;
                    border-radius: 6px;
                    color: #873b12;
                    font-size: 14px;
                    font-weight: 700;
                    text-align: center;
                ">
                    मंदिराच्या अधिकृत WhatsApp क्रमांकावर
                    आणि वरीलपैकी कोणत्याही एका संपर्क व्यक्तीला
                    पावती व पेमेंट स्क्रीनशॉट पाठवणे अनिवार्य आहे.
                </div>
            </div>

            <!-- Footer -->
            <div style="
                text-align: center;
                margin-top: 30px;
                padding-top: 18px;
                border-top: 2px solid #e5c5a5;
            ">
                <div style="
                    font-size: 23px;
                    font-weight: 700;
                    color: #a94f18;
                ">
                    ॥ जय श्री स्वामी समर्थ ॥
                </div>

                <div style="font-size: 13px; margin-top: 8px; color: #806b5b;">
                    आपल्या सेवाभावी योगदानाबद्दल मनःपूर्वक धन्यवाद!
                </div>

                <div style="font-size: 12px; margin-top: 8px; color: #806b5b;">
                    मंदिर संपर्क: 7276322376
                </div>
            </div>

        </div>
    `;

        document.body.appendChild(receipt);

        console.log("Receipt element:", receipt);
        console.log("Receipt HTML:", receipt.innerHTML);
        console.log("Receipt dimensions:", receipt.getBoundingClientRect());
        console.log("Receipt text:", receipt.innerText);


        try {
            if (document.fonts?.ready) {
                await document.fonts.ready;
            }

            // Wait for the receipt to render completely
            await new Promise((resolve) => {
                requestAnimationFrame(() => {
                    requestAnimationFrame(resolve);
                });
            });

            await new Promise((resolve) => setTimeout(resolve, 1000));


            const canvas = await html2canvas(receipt, {
                scale: 2,
                useCORS: true,
                backgroundColor: "#fffaf3",
                logging: true,
                width: 794,
                windowWidth: 794,
                scrollX: 0,
                scrollY: 0,
            });

            const imageData = canvas.toDataURL("image/jpeg", 0.98);

            const pdf = new jsPDF({
                orientation: "portrait",
                unit: "mm",
                format: "a4",
            });

            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();

            const margin = 8;

            const availableWidth = pageWidth - margin * 2;
            const availableHeight = pageHeight - margin * 2;

            const scale = Math.min(
                availableWidth / canvas.width,
                availableHeight / canvas.height
            );

            const pdfWidth = canvas.width * scale;
            const pdfHeight = canvas.height * scale;

            const x = (pageWidth - pdfWidth) / 2;
            const y = (pageHeight - pdfHeight) / 2;

            pdf.addImage(
                imageData,
                "JPEG",
                x,
                y,
                pdfWidth,
                pdfHeight
            );

            pdf.save(`Mahaprasad-${materialRegistrationSuccess}.pdf`);


        } catch (error) {
            console.error("PDF generation failed:", error);
            alert("Unable to generate receipt. Please try again.");
        } finally {
            document.body.removeChild(receipt);
        }

    }


    async function downloadFinancialSevaPDF() {
        if (!registrationSuccess || !selectedFood || !selectedDate) {
            alert("Registration details are not available.");
            return;
        }

        const escapeHTML = (value) =>
            String(value ?? "").replace(/[&<>"']/g, (char) => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
            })[char]);

        const formattedDate = new Date(
            `${selectedDate.seva_date}T00:00:00`
        ).toLocaleDateString("mr-IN", {
            day: "2-digit",
            month: "long",
            year: "numeric",
        });

        const amount = Number(selectedFood.fixed_amount).toLocaleString("en-IN");

        const receipt = document.createElement("div");

        receipt.style.cssText = `
        position: fixed;
        left: 0;
        top: 0;
        width: 794px;
        background: #fffaf3;
        color: #38291e;
        font-family: "Noto Sans Devanagari", sans-serif;
        box-sizing: border-box;
        z-index: 99999;
        pointer-events: none;
    `;

        receipt.innerHTML = `
        <div style="
            padding: 34px;
            background: #fffaf3;
            border: 3px solid #c46b25;
            box-sizing: border-box;
        ">

            <div style="
                background: #a94f18;
                color: white;
                text-align: center;
                padding: 25px 15px;
                border-radius: 12px;
            ">
                <div style="font-size: 21px; font-weight: 700;">
                    ॥ श्री स्वामी समर्थ ॥
                </div>

                <div style="font-size: 27px; font-weight: 700; margin-top: 10px;">
                    श्री स्वामी समर्थ दत्त मंदिर
                </div>

                <div style="font-size: 16px; margin-top: 5px;">
                    हिंजवडी, पुणे
                </div>
            </div>

            <div style="text-align: center; padding: 25px 0 18px;">
                <div style="
                    font-size: 24px;
                    color: #a94f18;
                    font-weight: 700;
                ">
                    महाप्रसाद आर्थिक सेवा पावती
                </div>

                <div style="font-size: 14px; color: #806b5b; margin-top: 6px;">
                    आर्थिक सेवा नोंदणीची पावती
                </div>
            </div>

            <div style="
                background: #fcebd9;
                border: 1px solid #e7bd91;
                border-radius: 8px;
                padding: 13px;
                text-align: center;
                font-size: 17px;
                font-weight: 700;
            ">
                नोंदणी क्रमांक:
                ${escapeHTML(registrationSuccess)}
            </div>

            <div style="margin-top: 25px;">
                <div style="
                    color: #a94f18;
                    font-size: 19px;
                    font-weight: 700;
                    border-bottom: 2px solid #e5c5a5;
                    padding-bottom: 8px;
                ">
                    भक्ताची माहिती
                </div>

                <table style="
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 12px;
                    font-size: 16px;
                ">
                    <tr>
                        <td style="padding: 10px; font-weight: 700; width: 35%;">
                            भक्ताचे नाव
                        </td>
                        <td style="padding: 10px;">
                            ${escapeHTML(fullName)}
                        </td>
                    </tr>
                    <tr style="background: #fff1e3;">
                        <td style="padding: 10px; font-weight: 700;">
                            मोबाईल क्रमांक
                        </td>
                        <td style="padding: 10px;">
                            ${escapeHTML(mobile)}
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 10px; font-weight: 700;">
                            महाप्रसाद दिनांक
                        </td>
                        <td style="padding: 10px;">
                            ${escapeHTML(formattedDate)}
                        </td>
                    </tr>
                    <tr style="background: #fff1e3;">
                        <td style="padding: 10px; font-weight: 700;">
                            महाप्रसादाचा प्रकार
                        </td>
                        <td style="padding: 10px;">
                            ${escapeHTML(selectedFood.food_type)}
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 10px; font-weight: 700;">
                            सेवा प्रकार
                        </td>
                        <td style="padding: 10px;">
                            आर्थिक सेवा (Financial Seva)
                        </td>
                    </tr>
                </table>
            </div>

            <div style="
                margin-top: 25px;
                padding: 20px;
                background: #fcebd9;
                border: 1px solid #e7bd91;
                border-radius: 10px;
                text-align: center;
            ">
                <div style="font-size: 17px; font-weight: 700; color: #a94f18;">
                    सेवा रक्कम
                </div>

                <div style="
                    font-size: 30px;
                    font-weight: 700;
                    color: #a94f18;
                    margin-top: 8px;
                ">
                    ₹${amount}
                </div>
            </div>

            <div style="
                margin-top: 22px;
                padding: 20px;
                background: #fff0df;
                border: 2px solid #c46b25;
                border-radius: 10px;
                text-align: center;
            ">
                <div style="
                    font-size: 19px;
                    font-weight: 700;
                    color: #a94f18;
                ">
                    पेमेंटची स्थिती
                </div>

                <div style="
                    margin-top: 12px;
                    padding: 12px;
                    background: #fff3cd;
                    border: 1px solid #e5c56b;
                    border-radius: 7px;
                    color: #805b0b;
                    font-size: 18px;
                    font-weight: 700;
                ">
                    पेमेंट पडताळणी प्रलंबित
                </div>

                <div style="
                    margin-top: 12px;
                    font-size: 15px;
                    line-height: 1.8;
                ">
                    आपला पेमेंट स्क्रीनशॉट प्राप्त झाला आहे.
                    मंदिराच्या सेवेकऱ्यांकडून पेमेंटची पडताळणी झाल्यानंतर
                    नोंदणीची स्थिती निश्चित केली जाईल.
                </div>
            </div>

            <div style="
                margin-top: 22px;
                padding: 18px;
                background: #fff0df;
                border: 1px solid #e7bd91;
                border-radius: 10px;
            ">
                <div style="
                    font-size: 18px;
                    font-weight: 700;
                    color: #a94f18;
                    text-align: center;
                ">
                    महत्त्वाची सूचना
                </div>

                <div style="font-size: 15px; line-height: 1.9; margin-top: 10px;">
                    कृपया ही पावती आणि पेमेंट स्क्रीनशॉट खालील दोन्ही ठिकाणी पाठवा:
                    <br/>
                    १. मंदिराचा अधिकृत WhatsApp क्रमांक:
                </div>

                <div style="
                    background: #a94f18;
                    color: white;
                    padding: 12px;
                    border-radius: 7px;
                    text-align: center;
                    font-size: 22px;
                    font-weight: 700;
                    margin-top: 8px;
                ">
                    7276322376
                </div>

                <div style="font-size: 15px; font-weight: 700; margin-top: 15px; color: #a94f18;">
                    २. खालीलपैकी कोणत्याही एका संपर्क व्यक्तीला:
                </div>

                <div style="font-size: 15px; line-height: 2; margin-top: 5px;">
                    • मोहन वाकळे – 9604134243
                    <br/>
                    • निखिल सागर – 8208027040
                    <br/>
                    • निखिल शिखळपुरे – 9356008769
                </div>

                <div style="
                    margin-top: 12px;
                    padding: 10px;
                    background: #f7dfc7;
                    border-radius: 6px;
                    color: #873b12;
                    font-size: 14px;
                    font-weight: 700;
                    text-align: center;
                ">
                    मंदिराच्या अधिकृत क्रमांकावर आणि वरीलपैकी
                    कोणत्याही एका संपर्क व्यक्तीला पावती व पेमेंट
                    स्क्रीनशॉट पाठवणे अनिवार्य आहे.
                </div>
            </div>

            <div style="
                text-align: center;
                margin-top: 30px;
                padding-top: 18px;
                border-top: 2px solid #e5c5a5;
            ">
                <div style="
                    font-size: 23px;
                    font-weight: 700;
                    color: #a94f18;
                ">
                    ॥ जय श्री स्वामी समर्थ ॥
                </div>

                <div style="font-size: 13px; margin-top: 8px; color: #806b5b;">
                    आपल्या सेवाभावी योगदानाबद्दल मनःपूर्वक धन्यवाद!
                </div>

                <div style="font-size: 12px; margin-top: 8px; color: #806b5b;">
                    मंदिर संपर्क: 7276322376
                </div>
            </div>

        </div>
    `;

        document.body.appendChild(receipt);

        try {
            if (document.fonts?.ready) {
                await document.fonts.ready;
            }

            await new Promise((resolve) => {
                requestAnimationFrame(() => {
                    requestAnimationFrame(resolve);
                });
            });

            await new Promise((resolve) => setTimeout(resolve, 1000));

            const canvas = await html2canvas(receipt, {
                scale: 2,
                useCORS: true,
                backgroundColor: "#fffaf3",
                logging: true,
                width: 794,
                windowWidth: 794,
                scrollX: 0,
                scrollY: 0,
            });

            const imageData = canvas.toDataURL("image/jpeg", 0.98);

            const pdf = new jsPDF({
                orientation: "portrait",
                unit: "mm",
                format: "a4",
            });

            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();

            const margin = 8;
            const availableWidth = pageWidth - margin * 2;
            const availableHeight = pageHeight - margin * 2;

            const scale = Math.min(
                availableWidth / canvas.width,
                availableHeight / canvas.height
            );

            const pdfWidth = canvas.width * scale;
            const pdfHeight = canvas.height * scale;

            const x = (pageWidth - pdfWidth) / 2;
            const y = (pageHeight - pdfHeight) / 2;

            pdf.addImage(
                imageData,
                "JPEG",
                x,
                y,
                pdfWidth,
                pdfHeight
            );

            pdf.save(`Financial-Mahaprasad-${registrationSuccess}.pdf`);

        } catch (error) {
            console.error("Financial Seva PDF generation failed:", error);
            alert("Unable to generate Financial Seva receipt. Please try again.");
        } finally {
            document.body.removeChild(receipt);
        }
    }



    const upiId = import.meta.env.VITE_UPI_ID;
    const upiName = import.meta.env.VITE_UPI_NAME;

    const upiLink = selectedFood && upiId && upiName
        ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(upiName)}&am=${Number(selectedFood.fixed_amount).toFixed(2)}&cu=INR&tn=${encodeURIComponent("Mahaprasad Seva")}`
        : "";



    return (
        <main className="mahaprasad-page">
            <div className="mp-container">

                <header className="mp-header">
                    {/* <div className="mp-logo">
            <img
              src=".\images\swami-logo.png"
              alt="Shree Swami Samarth"
            />
          </div> */}



                    <p className="mp-mantra">॥ श्री स्वामी समर्थ ॥</p>

                    <p className="mp-temple-name">
                        Shree Swami Samarth Dutta Mandir, Hinjewadi
                    </p>

                    <h1>Thursday Mahaprasad Seva</h1>

                    <p className="mp-subtitle">
                        Become a part of this sacred seva and receive
                        the blessings of Shri Swami Samarth.
                    </p>

                    <div className="mp-header-decoration">
                        ✦ &nbsp; जय जय स्वामी समर्थ &nbsp; ✦
                    </div>
                </header>

                <div className="mp-step-progress">
                    {[
                        { number: 1, label: "Date" },
                        { number: 2, label: "Food" },
                        { number: 3, label: "Seva" },
                        { number: 4, label: "Details" },
                    ].map((step) => (
                        <div
                            key={step.number}
                            className={`mp-step ${bookingStep === step.number
                                ? "active"
                                : bookingStep > step.number
                                    ? "completed"
                                    : ""
                                }`}
                        >
                            <div className="mp-step-number">
                                {bookingStep > step.number ? "✓" : step.number}
                            </div>

                            <span>{step.label}</span>
                        </div>
                    ))}
                </div>

                {bookingStep === 1 && (
                    <>

                        <section className="mp-calendar-card">

                            <div className="mp-calendar-heading">
                                <div>
                                    <span className="mp-section-label">SELECT YOUR DATE</span>
                                    <h2>Choose a Thursday</h2>
                                    <p>Find an available date for your Mahaprasad Seva.</p>
                                </div>

                                <div className="mp-calendar-icon">📅</div>
                            </div>

                            <div className="mp-month-navigation">
                                <button
                                    type="button"
                                    className="mp-nav-button"
                                    onClick={() => changeMonth(-1)}
                                    aria-label="Previous month"
                                >
                                    ‹
                                </button>

                                <h3>{monthName}</h3>

                                <button
                                    type="button"
                                    className="mp-nav-button"
                                    onClick={() => changeMonth(1)}
                                    aria-label="Next month"
                                >
                                    ›
                                </button>
                            </div>

                            <div className="mp-calendar-grid">

                                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                                    (day) => (
                                        <div className="mp-weekday" key={day}>
                                            {day}
                                        </div>
                                    )
                                )}

                                {Array.from({ length: firstDay }).map((_, index) => (
                                    <div key={`empty-${index}`} />
                                ))}

                                {Array.from({ length: daysInMonth }).map((_, index) => {
                                    const day = index + 1;
                                    const info = getDateInfo(day);

                                    const available = info?.is_available === true;
                                    const booked = info?.is_booked === true;

                                    //   const selected =
                                    //     selectedDate?.mahaprasad_date_id ===
                                    //     info?.mahaprasad_date_id;

                                    const selected =
                                        selectedDate !== null &&
                                        info !== undefined &&
                                        selectedDate.mahaprasad_date_id ===
                                        info.mahaprasad_date_id;

                                    let status = "unavailable";

                                    if (available) status = "available";
                                    else if (booked) status = "booked";

                                    if (selected) status = "selected";

                                    // console.log(day, status, info);

                                    return (
                                        <button
                                            type="button"
                                            key={day}
                                            disabled={!available || loading}
                                            onClick={() => selectDate(info)}
                                            className={`mp-date ${status}`}
                                            aria-label={`${day} ${monthName}, ${status}`}
                                        >
                                            <span>{day}</span>
                                            {available && <small>Open</small>}
                                            {booked && <small>Booked</small>}
                                        </button>
                                    );
                                })}
                            </div>


                            <div className="mp-legend">
                                <span>
                                    <i className="legend-green" />
                                    Available
                                </span>

                                <span>
                                    <i className="legend-red" />
                                    Booked
                                </span>

                                <span>
                                    <i className="legend-grey" />
                                    Unavailable
                                </span>
                            </div>

                            {loading && (
                                <div className="mp-message">
                                    Loading available dates...
                                </div>
                            )}

                            {error && (
                                <div className="mp-error">
                                    <p>{error}</p>
                                    <button type="button" onClick={loadCalendar}>
                                        Try again
                                    </button>
                                </div>
                            )}

                            {!loading && !error && dates.length === 0 && (
                                <div className="mp-empty">
                                    <span>🪔</span>
                                    <p>Upcoming Mahaprasad dates will be announced soon.</p>
                                </div>
                            )}
                        </section>

                    </>

                )}

                {bookingStep === 2 && selectedDate && (
                    <section className="mp-selected-card">
                        <div className="mp-selected-icon">✓</div>

                        <div>
                            <span>YOUR SELECTED DATE</span>
                            <h3>{formatDate(selectedDate.seva_date)}</h3>
                            <p>This Thursday is available for Mahaprasad Seva.</p>
                        </div>
                    </section>
                )}

                {bookingStep === 2 && selectedDate && (
                    <section className="mp-selected-card">
                        <div className="w-full">
                            <span>SELECT YOUR MAHAPRASAD</span>
                            <h3 className="text-xl font-bold mt-2 mb-4">
                                Available Food Options
                            </h3>

                            {loadingFoodOptions && <p>Loading food options...</p>}

                            {foodError && (
                                <p className="text-red-600">{foodError}</p>
                            )}

                            {!loadingFoodOptions && !foodError && foodOptions.length === 0 && (
                                <p>No food options are currently available for this date.</p>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                                {foodOptions.map((food) => (
                                    <button
                                        type="button"
                                        key={food.id}
                                        onClick={() => setSelectedFood(food)}
                                        className={`text-left border rounded-xl p-4 transition ${selectedFood?.id === food.id
                                            ? "border-orange-500 bg-orange-50"
                                            : "border-slate-200 bg-white"
                                            }`}
                                    >
                                        <h4 className="font-bold text-slate-800">
                                            {food.food_type}
                                        </h4>

                                        <p className="text-orange-700 font-semibold mt-2">
                                            ₹{Number(food.fixed_amount).toLocaleString("en-IN")}
                                        </p>

                                        <p className="text-xs text-slate-500 mt-2">
                                            {selectedFood?.id === food.id
                                                ? "Selected ✓"
                                                : "Select this option"}
                                        </p>
                                    </button>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {bookingStep === 3 && selectedFood && (
                    <section className="mp-selected-card">
                        <div className="w-full">
                            <span>INGREDIENT REQUIREMENTS</span>

                            <h3 className="text-xl font-bold mt-2 mb-3">
                                {selectedFood.food_type}
                            </h3>

                            <p className="text-sm text-slate-600 mb-4">
                                Complete ingredients required for this Mahaprasad seva.
                            </p>

                            {loadingMaterials && <p>Loading ingredients...</p>}

                            {materialsError && (
                                <p className="text-red-600">{materialsError}</p>
                            )}

                            {!loadingMaterials && !materialsError && foodMaterials.length === 0 && (
                                <p className="text-sm text-slate-500">
                                    No ingredients have been configured for this food option yet.
                                </p>
                            )}


                            {foodMaterials.length > 0 && (
                                <>
                                    <div className="mp-materials-grid">
                                        {(showAllMaterials
                                            ? foodMaterials
                                            : foodMaterials.slice(0, 3)
                                        ).map((item, index) => (
                                            <div className="mp-material-item" key={item.id}>
                                                <div className="mp-material-number">
                                                    {index + 1}
                                                </div>

                                                <div className="mp-material-info">
                                                    <span className="mp-material-name">
                                                        {item.material_name}
                                                    </span>

                                                    <span className="mp-material-quantity">
                                                        {item.quantity} {item.unit}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {foodMaterials.length > 3 && (
                                        <button
                                            type="button"
                                            onClick={() => setShowAllMaterials(!showAllMaterials)}
                                            className="mp-material-toggle"
                                        >
                                            {showAllMaterials
                                                ? "Show Less ↑"
                                                : `View All ${foodMaterials.length} Ingredients ↓`
                                            }
                                        </button>
                                    )}
                                </>
                            )}

                        </div>
                    </section>
                )}

                {bookingStep === 3 && selectedFood && (
                    <section className="mp-selected-card">
                        <div className="w-full">
                            <span>CHOOSE YOUR CONTRIBUTION</span>

                            <h3 className="text-xl font-bold mt-2 mb-4">
                                Select Seva Type
                            </h3>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedSeva("Financial");
                                        setMaterialsConfirmed(false);
                                    }}
                                    className={`text-left border rounded-xl p-5 ${selectedSeva === "Financial"
                                        ? "border-orange-500 bg-orange-50"
                                        : "border-slate-200 bg-white"
                                        }`}
                                >
                                    <div className="text-2xl mb-2">🙏</div>

                                    <h4 className="font-bold text-slate-800">
                                        Financial Seva
                                    </h4>

                                    <p className="text-sm text-slate-600 mt-2">
                                        Contribute the fixed sponsorship amount through UPI.
                                    </p>

                                    <p className="text-lg font-bold text-orange-700 mt-3">
                                        ₹{Number(selectedFood.fixed_amount).toLocaleString("en-IN")}
                                    </p>

                                    <p className="text-xs text-slate-500 mt-2">
                                        {selectedSeva === "Financial" ? "Selected ✓" : "Select Financial Seva"}
                                    </p>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setSelectedSeva("Material")}
                                    className={`text-left border rounded-xl p-5 ${selectedSeva === "Material"
                                        ? "border-orange-500 bg-orange-50"
                                        : "border-slate-200 bg-white"
                                        }`}
                                >
                                    <div className="text-2xl mb-2">🥣</div>

                                    <h4 className="font-bold text-slate-800">
                                        Material Seva
                                    </h4>

                                    <p className="text-sm text-slate-600 mt-2">
                                        Arrange all ingredients and quantities required for this Mahaprasad.
                                    </p>

                                    <p className="text-sm font-semibold text-green-700 mt-3">
                                        Contribute ingredients directly
                                    </p>

                                    <p className="text-xs text-slate-500 mt-2">
                                        {selectedSeva === "Material" ? "Selected ✓" : "Select Material Seva"}
                                    </p>
                                </button>
                            </div>

                            {selectedSeva === "Material" && (
                                <div className="mt-5 bg-orange-50 border border-orange-200 rounded-xl p-4">
                                    <p className="font-semibold text-slate-800">
                                        Material Seva Confirmation
                                    </p>

                                    <p className="text-sm text-slate-600 mt-2">
                                        I confirm that I will arrange all the ingredients
                                        and quantities listed above for the selected
                                        Mahaprasad date.
                                    </p>

                                    <label className="flex items-start gap-3 mt-4 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={materialsConfirmed}
                                            onChange={(e) => setMaterialsConfirmed(e.target.checked)}
                                            className="mt-1 accent-orange-600"
                                        />

                                        <span className="text-sm font-medium text-slate-700">
                                            Yes, I agree to arrange all the required materials.
                                        </span>
                                    </label>

                                </div>
                            )}
                        </div>
                    </section>
                )}


                {bookingStep === 4 && selectedFood && selectedSeva && (
                    <section className="mp-selected-card mp-details-card">
                        <div className="w-full">

                            <div className="mp-premium-heading">
                                <div className="mp-premium-icon">🙏</div>
                                <div>
                                    <span>DEVOTEE INFORMATION</span>
                                    <h3>Your Details</h3>
                                    <p>Your information for this sacred seva</p>
                                </div>
                            </div>

                            {fullName && /^[6-9]\d{9}$/.test(mobile) ? (
                                <>
                                    <div className="mp-details-success">
                                        <span>✓</span>
                                        Details added successfully
                                    </div>

                                    <div className="mp-devotee-info-grid">

                                        <div className="mp-info-item">
                                            <span className="mp-info-icon">👤</span>
                                            <div>
                                                <small>DEVOTEE NAME</small>
                                                <p>{fullName}</p>
                                            </div>
                                        </div>

                                        <div className="mp-info-item">
                                            <span className="mp-info-icon">📱</span>
                                            <div>
                                                <small>MOBILE NUMBER</small>
                                                <p>{mobile}</p>
                                            </div>
                                        </div>

                                        <div className="mp-info-item mp-address-item">
                                            <span className="mp-info-icon">📍</span>
                                            <div>
                                                <small>ADDRESS</small>
                                                <p>{address || "Not provided"}</p>
                                            </div>
                                        </div>

                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setShowDevoteeModal(true)}
                                        className="mp-edit-details"
                                    >
                                        ✎ Edit Your Details
                                    </button>
                                </>
                            ) : (
                                <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
                                    <p className="text-sm text-slate-700">
                                        Please complete your details in the popup to continue with your Mahaprasad Seva.
                                    </p>
                                </div>
                            )}

                        </div>
                    </section>
                )}


                {bookingStep === 4 && selectedSeva === "Material" && (
                    <section className="mp-selected-card">
                        <div className="w-full">
                            <span>MATERIAL SEVA CONFIRMATION</span>

                            <h3 className="text-xl font-bold mt-2 mb-3">
                                Confirm Your Registration
                            </h3>

                            <p className="text-sm text-slate-600 mb-4">
                                Please confirm that you will arrange all the required
                                ingredients for the selected Mahaprasad date.
                            </p>

                            <button
                                type="button"
                                onClick={submitMaterialSeva}
                                disabled={
                                    isSubmitting ||
                                    !materialsConfirmed ||
                                    !fullName.trim() ||
                                    !/^[6-9]\d{9}$/.test(mobile)
                                }
                                className="w-full rounded-lg bg-orange-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
                            >
                                {isSubmitting
                                    ? "Submitting Registration..."
                                    : "Confirm Material Seva Registration"}
                            </button>

                            {materialRegistrationSuccess && (
                                <div className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4">
                                    <h3 className="text-lg font-bold text-green-800">
                                        Material Seva Registration Successful!
                                    </h3>

                                    <p className="mt-2 text-sm text-green-700">
                                        Your registration has been submitted. The temple
                                        volunteers will verify the materials when received.
                                    </p>

                                    <p className="mt-3 font-semibold text-green-900">
                                        Reference Number: {materialRegistrationSuccess}
                                    </p>

                                    <button
                                        type="button"
                                        onClick={downloadMaterialSevaPDF}
                                        className="mt-4 w-full rounded-lg bg-green-700 px-5 py-3 font-semibold text-white"
                                    >
                                        Download Material Seva Receipt
                                    </button>
                                </div>
                            )}
                        </div>
                    </section>
                )}

                {bookingStep === 4 && selectedFood && selectedSeva === "Financial" && (
                    <section className="mp-selected-card">
                        <div className="w-full text-center">
                            <span>FINANCIAL SEVA PAYMENT</span>

                            <h3 className="text-xl font-bold mt-2 mb-3">
                                Complete Your Seva
                            </h3>

                            <p className="text-sm text-slate-600 mb-4">
                                Your details have been saved. Continue to the payment
                                window to scan the UPI QR code and upload your screenshot.
                            </p>

                            <p className="text-2xl font-bold text-orange-700 mb-4">
                                ₹{Number(selectedFood.fixed_amount).toLocaleString("en-IN")}
                            </p>

                            <button
                                type="button"
                                onClick={() => setShowPaymentModal(true)}
                                className="w-full rounded-xl bg-orange-600 px-5 py-3 font-semibold text-white"
                            >
                                Open Payment QR
                            </button>
                        </div>
                    </section>
                )}

                {bookingStep >= 1 && bookingStep <= 4 && (
                    <div className="mp-step-navigation">
                        <button
                            type="button"
                            onClick={goToPreviousStep}
                            disabled={bookingStep === 1}
                            className="mp-back-button"
                        >
                            ← Back
                        </button>

                        {bookingStep < 4 && (
                            <button
                                type="button"
                                onClick={goToNextStep}
                                className="mp-next-button"
                            >
                                Continue →
                            </button>
                        )}
                    </div>
                )}


                {bookingStep === 5 && (
                    <section className="mp-success-card">
                        <div className="mp-success-icon">✓</div>

                        <h2>Registration Successful!</h2>

                        <p className="mp-success-message">
                            जय जय स्वामी समर्थ! Your Mahaprasad Seva registration
                            has been submitted successfully.
                        </p>

                        <div className="mp-success-details">
                            <p>
                                <strong>Devotee:</strong> {fullName}
                            </p>

                            <p>
                                <strong>Date:</strong> {formatDate(selectedDate.seva_date)}
                            </p>

                            <p>
                                <strong>Food:</strong> {selectedFood.food_type}
                            </p>

                            <p>
                                <strong>Seva Type:</strong> {selectedSeva}
                            </p>

                            <p>
                                <strong>Reference Number:</strong>{" "}
                                {registrationSuccess || materialRegistrationSuccess}
                            </p>
                        </div>


                        {selectedSeva === "Financial" && (
                            <>
                                <p className="mp-success-note">
                                    Your payment screenshot has been submitted.
                                    Temple volunteers will verify your payment.
                                </p>

                                <button
                                    type="button"
                                    onClick={downloadFinancialSevaPDF}
                                    className="mp-success-download"
                                >
                                    Download Financial Seva Receipt
                                </button>
                            </>
                        )}


                        {selectedSeva === "Material" && (
                            <>
                                <p className="mp-success-note">
                                    Please arrange all the required ingredients.
                                    Volunteers will verify the materials when received.
                                </p>

                                <button
                                    type="button"
                                    onClick={downloadMaterialSevaPDF}
                                    className="mp-success-download"
                                >
                                    Download Material List PDF
                                </button>
                            </>
                        )}

                        <p className="mp-success-footer">
                            Thank you for being part of this sacred seva.
                            <br />
                            🙏 श्री स्वामी समर्थ 🙏
                        </p>
                    </section>
                )}

                <footer className="mp-footer">
                    <p>🙏 सेवा ही परम धर्म है 🙏</p>
                    <span>Shree Swami Samarth Dutta Mandir · Hinjewadi, Pune</span>
                </footer>

                {showDevoteeModal && (
                    <div className="mp-modal-overlay">
                        <div className="mp-devotee-modal">
                            <div className="flex items-center justify-between mb-5">
                                <div>
                                    <span className="text-sm font-bold text-orange-600">
                                        DEVOTEE INFORMATION
                                    </span>

                                    <h3 className="text-xl font-bold mt-1">
                                        Enter Your Details
                                    </h3>
                                </div>

                                {fullName.trim() && /^[6-9]\d{9}$/.test(mobile) && (
                                    <button
                                        type="button"
                                        onClick={() => setShowDevoteeModal(false)}
                                        className="text-2xl text-slate-500"
                                        aria-label="Close popup"
                                    >
                                        ×
                                    </button>
                                )}
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-semibold mb-2">
                                        Full Name *
                                    </label>

                                    <input
                                        type="text"
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        placeholder="Enter your full name"
                                        maxLength={100}
                                        className="w-full border border-slate-300 rounded-xl px-4 py-3"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold mb-2">
                                        Mobile Number *
                                    </label>

                                    <input
                                        type="tel"
                                        value={mobile}
                                        onChange={(e) =>
                                            setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))
                                        }
                                        placeholder="Enter 10-digit mobile number"
                                        maxLength={10}
                                        inputMode="numeric"
                                        className="w-full border border-slate-300 rounded-xl px-4 py-3"
                                    />

                                    {mobile.length > 0 && mobile.length < 10 && (
                                        <p className="text-red-600 text-sm mt-1">
                                            Please enter a valid 10-digit mobile number.
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-sm font-semibold mb-2">
                                        Address (Optional)
                                    </label>

                                    <textarea
                                        value={address}
                                        onChange={(e) => setAddress(e.target.value)}
                                        placeholder="Enter your address"
                                        rows={3}
                                        maxLength={300}
                                        className="w-full border border-slate-300 rounded-xl px-4 py-3"
                                    />
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    if (!fullName.trim()) {
                                        alert("Please enter your full name.");
                                        return;
                                    }

                                    if (!/^[6-9]\d{9}$/.test(mobile)) {
                                        alert("Please enter a valid 10-digit mobile number.");
                                        return;
                                    }

                                    setShowDevoteeModal(false);

                                    if (selectedSeva === "Financial") {
                                        setShowPaymentModal(true);
                                    }
                                }}
                                className="mt-6 w-full rounded-xl bg-orange-600 px-5 py-3 font-semibold text-white"
                            >
                                Save Details
                            </button>
                        </div>
                    </div>
                )}

                {showPaymentModal && (
                    <div className="mp-modal-overlay">
                        <div className="mp-payment-modal">

                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <span className="text-sm font-bold text-orange-600">
                                        FINANCIAL SEVA
                                    </span>

                                    <h3 className="text-xl font-bold mt-1">
                                        Complete Your Payment
                                    </h3>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setShowPaymentModal(false)}
                                    disabled={isSubmitting}
                                    className="text-2xl text-slate-500 disabled:opacity-30"
                                    aria-label="Close payment popup"
                                >
                                    ×
                                </button>
                            </div>

                            <p className="text-sm text-slate-600 text-center">
                                Scan this QR code using any UPI application.
                            </p>

                            <div className="mp-payment-qr-card flex flex-col items-center mt-3 p-3 bg-white border rounded-xl">
                                {upiLink ? (
                                    <QRCodeSVG
                                        value={upiLink}
                                        size={200}
                                        level="H"
                                    />
                                ) : (
                                    <p className="text-red-600">
                                        UPI details are not configured.
                                    </p>
                                )}

                                <p className="font-bold text-2xl text-orange-700 mt-4">
                                    ₹{Number(selectedFood.fixed_amount).toLocaleString("en-IN")}
                                </p>

                                <p className="text-sm font-semibold mt-2">
                                    {upiName}
                                </p>

                                <p className="text-xs text-slate-500 mt-1">
                                    UPI ID: {upiId}
                                </p>
                            </div>

                            <div className="mp-payment-upload mt-3">
                                <label className="block text-sm font-semibold mb-2">
                                    Upload Payment Screenshot *
                                </label>

                                <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];

                                        setPaymentProofError("");
                                        setPaymentProof(null);

                                        if (!file) return;

                                        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                                            setPaymentProofError("Please upload a JPG, PNG or WEBP image.");
                                            e.target.value = "";
                                            return;
                                        }

                                        if (file.size > 5 * 1024 * 1024) {
                                            setPaymentProofError("Screenshot must be smaller than 5 MB.");
                                            e.target.value = "";
                                            return;
                                        }

                                        setPaymentProof(file);
                                    }}
                                    className="w-full border border-slate-300 rounded-xl p-3"
                                />

                                {paymentProof && (
                                    <p className="text-sm text-green-700 mt-2">
                                        Selected: {paymentProof.name}
                                    </p>
                                )}

                                {paymentProofError && (
                                    <p className="text-sm text-red-600 mt-2">
                                        {paymentProofError}
                                    </p>
                                )}

                                <p className="text-xs text-slate-500 mt-2">
                                    JPG, PNG or WEBP. Maximum size: 5 MB.
                                </p>

                                <button
                                    type="button"
                                    onClick={submitFinancialSeva}
                                    disabled={
                                        isSubmitting ||
                                        !paymentProof ||
                                        !fullName.trim() ||
                                        !/^[6-9]\d{9}$/.test(mobile)
                                    }
                                    className="mp-payment-submit mt-5 w-full rounded-xl bg-orange-600 px-5 py-3 font-semibold text-white disabled:opacity-50">
                                    {isSubmitting
                                        ? "Submitting Registration..."
                                        : "Submit Financial Seva"}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

            </div>
        </main>
    );
}
