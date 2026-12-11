
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function StoreSettingsPage() {
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [upiId, setUpiId] = useState("");
    const [qrUrl, setQrUrl] = useState("");
    const [qrFile, setQrFile] = useState<File | null>(null);
    const [qrRemoved, setQrRemoved] = useState(false);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        const loadSettings = async () => {
            const {
                data: { user },
                error: userError,
            } = await supabase.auth.getUser();

            if (userError || !user) {
                router.replace("/admin");
                return;
            }

            const { data: isAdmin, error: adminError } =
                await supabase.rpc("is_admin");

            if (adminError || !isAdmin) {
                await supabase.auth.signOut();
                router.replace("/admin");
                return;
            }

            const { data, error: settingsError } = await supabase
                .from("store_settings")
                .select("*")
                .eq("id", 1)
                .maybeSingle();

            if (!active) return;

            if (settingsError) {
                setError("Unable to load store settings.");
            } else if (data) {
                setUpiId(data.upi_id || "");
                setQrUrl(data.upi_qr_url || "");
            }

            setLoading(false);
        };

        loadSettings();

        return () => {
            active = false;
        };
    }, [router]);

    const handleSave = async () => {
        setSaving(true);
        setError("");
        setMessage("");

        try {
            let finalQrUrl: string | null = qrRemoved
                ? null
                : qrUrl || null;

            // Upload new QR image if selected
            if (qrFile) {
                const allowedTypes = [
                    "image/png",
                    "image/jpeg",
                    "image/webp",
                ];

                if (!allowedTypes.includes(qrFile.type)) {
                    throw new Error(
                        "Please select a PNG, JPG or WEBP image."
                    );
                }

                if (qrFile.size > 5 * 1024 * 1024) {
                    throw new Error(
                        "QR image must be smaller than 5 MB."
                    );
                }

                const extension =
                    qrFile.name.split(".").pop()?.toLowerCase() || "png";

                const filePath = `store/upi-qr-${Date.now()}.${extension}`;

                const { error: uploadError } = await supabase.storage
                    .from("product-images")
                    .upload(filePath, qrFile, {
                        upsert: false,
                        contentType: qrFile.type,
                    });

                if (uploadError) {
                    throw uploadError;
                }

                const { data } = supabase.storage
                    .from("product-images")
                    .getPublicUrl(filePath);

                finalQrUrl = data.publicUrl;
            }

            // Save UPI ID and QR URL independently
            const { error: saveError } = await supabase
                .from("store_settings")
                .upsert({
                    id: 1,
                    upi_id: upiId.trim() || null,
                    upi_qr_url: finalQrUrl,
                    updated_at: new Date().toISOString(),
                });

            if (saveError) {
                throw saveError;
            }

            setQrUrl(finalQrUrl || "");
            setQrFile(null);
            setQrRemoved(false);

            setMessage("Store settings saved successfully.");
        } catch (err) {
            const errorMessage =
                err instanceof Error
                    ? err.message
                    : "Something went wrong.";

            setError(errorMessage);
        } finally {
            setSaving(false);
        }
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.replace("/admin");
    };

    if (loading) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-[#eeeee8]">
                <p className="text-xs font-black tracking-[0.25em] text-[#171815]">
                    LOADING STORE SETTINGS...
                </p>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-[#eeeee8] text-[#171815]">

            {/* Header */}
            <header className="border-b border-[#d4d4cb]">
                <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-5 md:px-10">
                    <div>
                        <h1 className="text-2xl font-black tracking-[-0.08em]">
                            URBAN<span className="text-[#c8ff00]">.</span>AURA
                        </h1>

                        <p className="mt-1 text-[9px] font-bold tracking-[0.3em]">
                            STORE SETTINGS
                        </p>
                    </div>

                    <div className="flex gap-2">
                        <button
                            onClick={() => router.push("/admin/dashboard")}
                            className="border border-[#171815] px-4 py-3 text-[10px] font-black tracking-widest transition hover:bg-[#d4d4cb]"
                        >
                            DASHBOARD
                        </button>

                        <button
                            onClick={handleLogout}
                            className="bg-[#171815] px-4 py-3 text-[10px] font-black tracking-widest text-[#c8ff00] transition hover:bg-[#c8ff00] hover:text-[#171815]"
                        >
                            LOG OUT ↗
                        </button>
                    </div>
                </div>
            </header>

            <div className="mx-auto max-w-[1100px] px-5 py-10 md:px-10 md:py-14">

                {/* Heading */}
                <div className="mb-10">
                    <p className="mb-3 text-[10px] font-black tracking-[0.3em]">
                        <span className="text-[#c8ff00]">●</span> CONTROL CENTER / 004
                    </p>

                    <h2 className="text-4xl font-black tracking-[-0.07em] md:text-6xl">
                        STORE SETTINGS<span className="text-[#c8ff00]">.</span>
                    </h2>

                    <p className="mt-4 text-sm text-[#66665e]">
                        Manage your UPI payment details and QR code.
                    </p>
                </div>

                {/* Messages */}
                {error && (
                    <div className="mb-6 border border-red-300 bg-red-50 p-4 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {message && (
                    <div className="mb-6 border border-[#737951] bg-[#e3e3da] p-4 text-sm font-bold text-[#171815]">
                        {message}
                    </div>
                )}

                {/* UPI ID */}
                <section className="mb-7 bg-[#e3e3da] p-6 md:p-8">
                    <p className="text-[10px] font-black tracking-[0.2em] text-[#66665e]">
                        PAYMENT CONFIGURATION / 001
                    </p>

                    <h3 className="mt-4 text-2xl font-black">
                        UPI ID
                    </h3>

                    <p className="mt-2 text-sm text-[#66665e]">
                        Enter the UPI ID where customers will send payments.
                        This field is optional.
                    </p>

                    <input
                        type="text"
                        value={upiId}
                        onChange={(event) => setUpiId(event.target.value)}
                        placeholder="yourname@upi"
                        className="mt-6 w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-4 text-sm text-[#171815] outline-none focus:border-[#171815]"
                    />

                    {upiId.trim() && (
                        <button
                            type="button"
                            onClick={() => setUpiId("")}
                            className="mt-4 border border-red-700 px-4 py-3 text-[10px] font-black tracking-widest text-red-700 transition hover:bg-red-700 hover:text-white"
                        >
                            REMOVE UPI ID ×
                        </button>
                    )}
                </section>

                {/* QR Code */}
                <section className="bg-[#e3e3da] p-6 md:p-8">
                    <p className="text-[10px] font-black tracking-[0.2em] text-[#66665e]">
                        PAYMENT CONFIGURATION / 002
                    </p>

                    <h3 className="mt-4 text-2xl font-black">
                        PAYMENT QR CODE
                    </h3>

                    <p className="mt-2 text-sm leading-6 text-[#66665e]">
                        Upload your UPI QR image. This field is optional.
                    </p>

                    {/* Current QR */}
                    {qrUrl && !qrRemoved && (
                        <div className="mt-6">
                            <p className="mb-3 text-[10px] font-black tracking-widest">
                                CURRENT QR CODE
                            </p>

                            <div className="inline-block bg-white p-4">
                                <img
                                    src={qrUrl}
                                    alt="Store UPI QR Code"
                                    className="h-56 w-56 object-contain"
                                />
                            </div>
                        </div>
                    )}

                    {/* QR removed notice */}
                    {qrRemoved && (
                        <p className="mt-6 text-sm font-bold text-red-700">
                            QR code will be removed when you save settings.
                        </p>
                    )}

                    {/* Upload / Replace QR */}
                    <div className="mt-6">
                        <label className="mb-3 block text-[10px] font-black tracking-widest">
                            {qrUrl && !qrRemoved
                                ? "REPLACE QR CODE"
                                : "UPLOAD QR CODE"}
                        </label>

                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(event) => {
                                const file =
                                    event.target.files?.[0] || null;

                                setQrFile(file);

                                if (file) {
                                    setQrRemoved(false);
                                }
                            }}
                            className="block w-full text-sm file:mr-4 file:border-0 file:bg-[#171815] file:px-5 file:py-3 file:text-[10px] file:font-black file:tracking-widest file:text-[#c8ff00]"
                        />

                        {qrFile && (
                            <p className="mt-3 text-xs font-bold text-[#171815]">
                                Selected: {qrFile.name}
                            </p>
                        )}

                        <p className="mt-3 text-[10px] text-[#66665e]">
                            PNG, JPG or WEBP. Maximum file size: 5 MB.
                        </p>

                        {/* Remove QR */}
                        {(qrUrl || qrFile) && !qrRemoved && (
                            <button
                                type="button"
                                onClick={() => {
                                    setQrFile(null);
                                    setQrRemoved(true);
                                }}
                                className="mt-5 border border-red-700 px-4 py-3 text-[10px] font-black tracking-widest text-red-700 transition hover:bg-red-700 hover:text-white"
                            >
                                REMOVE QR CODE ×
                            </button>
                        )}
                    </div>
                </section>

                {/* Save */}
                <div className="mt-8">
                    <button
                        onClick={handleSave}
                        disabled={saving}
                        className="w-full bg-[#171815] px-8 py-5 text-xs font-black tracking-[0.2em] text-[#c8ff00] transition hover:bg-[#c8ff00] hover:text-[#171815] disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
                    >
                        {saving ? "SAVING..." : "SAVE SETTINGS ↗"}
                    </button>
                </div>

                {/* Important Note */}
                <div className="mt-8 border-l-4 border-[#c8ff00] bg-[#e3e3da] p-5">
                    <p className="text-xs font-black tracking-widest">
                        IMPORTANT
                    </p>

                    <p className="mt-2 text-xs leading-6 text-[#55564f]">
                        UPI ID and QR code are optional and can be managed
                        independently. Always verify payments in your actual
                        UPI account. A customer-provided screenshot alone
                        is not proof of successful payment.
                    </p>
                </div>

                {/* Footer */}
                <div className="mt-16 border-t border-[#d4d4cb] pt-6">
                    <div className="flex flex-wrap justify-between gap-3 text-[9px] font-bold tracking-[0.15em] text-[#66665e]">
                        <p>URBAN AURA CLOTHING © 2026</p>
                        <p>STORE SETTINGS PANEL</p>
                    </div>
                </div>

            </div>
        </main>
    );
}
