
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Stats = {
    products: number;
    collections: number;
    orders: number;
};

export default function AdminDashboard() {
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [adminEmail, setAdminEmail] = useState("");
    const [stats, setStats] = useState<Stats>({
        products: 0,
        collections: 0,
        orders: 0,
    });

    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        const verifyAdmin = async () => {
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

            if (!active) return;

            setAdminEmail(user.email || "");

            const [
                productsResult,
                collectionsResult,
                ordersResult,
            ] = await Promise.all([
                supabase.from("products").select("*", {
                    count: "exact",
                    head: true,
                }),

                supabase.from("collections").select("*", {
                    count: "exact",
                    head: true,
                }),

                supabase.from("orders").select("*", {
                    count: "exact",
                    head: true,
                }),
            ]);

            if (!active) return;

            if (
                productsResult.error ||
                collectionsResult.error ||
                ordersResult.error
            ) {
                setError("Unable to load dashboard statistics.");
            } else {
                setStats({
                    products: productsResult.count || 0,
                    collections: collectionsResult.count || 0,
                    orders: ordersResult.count || 0,
                });
            }

            setLoading(false);
        };

        verifyAdmin();

        return () => {
            active = false;
        };
    }, [router]);

    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.replace("/admin");
    };

    if (loading) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-[#eeeee8]">
                <p className="text-xs font-black tracking-[0.25em] text-[#171815]">
                    VERIFYING ADMIN ACCESS...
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

                        <p className="mt-1 text-[9px] font-bold tracking-[0.3em] text-[#171815]">
                            ADMINISTRATION PANEL
                        </p>
                    </div>

                    <button
                        onClick={handleLogout}
                        className="bg-[#171815] px-5 py-3 text-[10px] font-black tracking-widest text-[#c8ff00] transition hover:bg-[#c8ff00] hover:text-[#171815]"
                    >
                        LOG OUT ↗
                    </button>
                </div>
            </header>

            <div className="mx-auto max-w-[1500px] px-5 py-10 md:px-10 md:py-14">

                {/* Welcome */}
                <div className="mb-10">
                    <p className="mb-3 text-[10px] font-black tracking-[0.3em] text-[#171815]">
                        <span className="text-[#c8ff00]">●</span> CONTROL CENTER / 001
                    </p>

                    <h2 className="text-4xl font-black tracking-[-0.07em] md:text-6xl">
                        DASHBOARD<span className="text-[#c8ff00]">.</span>
                    </h2>

                    <p className="mt-4 text-sm text-[#66665e]">
                        Welcome back, {adminEmail}
                    </p>
                </div>

                {error && (
                    <div className="mb-6 border border-red-300 bg-red-50 p-4 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {/* Statistics */}
                <div className="mb-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">

                    <div className="bg-[#171815] p-7 text-white">
                        <p className="text-[10px] font-bold tracking-[0.2em] text-white/60">
                            TOTAL PRODUCTS
                        </p>

                        <h3 className="mt-5 text-5xl font-black text-[#c8ff00]">
                            {stats.products}
                        </h3>

                        <p className="mt-3 text-xs text-white/60">
                            Products in your store
                        </p>
                    </div>

                    <div className="bg-[#e3e3da] p-7">
                        <p className="text-[10px] font-bold tracking-[0.2em] text-[#55564f]">
                            TOTAL COLLECTIONS
                        </p>

                        <h3 className="mt-5 text-5xl font-black text-[#171815]">
                            {stats.collections}
                        </h3>

                        <p className="mt-3 text-xs text-[#55564f]">
                            Store collections
                        </p>
                    </div>

                    <div className="bg-[#c8ff00] p-7">
                        <p className="text-[10px] font-bold tracking-[0.2em] text-[#171815]">
                            TOTAL ORDERS
                        </p>

                        <h3 className="mt-5 text-5xl font-black text-[#171815]">
                            {stats.orders}
                        </h3>

                        <p className="mt-3 text-xs text-[#171815]/70">
                            Customer orders
                        </p>
                    </div>

                </div>

                {/* Management */}
                <div className="mb-7">
                    <p className="mb-3 text-[10px] font-black tracking-[0.3em] text-[#171815]">
                        <span className="text-[#c8ff00]">●</span> STORE MANAGEMENT
                    </p>

                    <h3 className="text-3xl font-black tracking-tight">
                        MANAGE YOUR STORE<span className="text-[#c8ff00]">.</span>
                    </h3>
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">

                    {[
                        {
                            number: "01",
                            title: "PRODUCTS",
                            description: "Add, edit, delete and manage products.",
                            status: "NEXT MODULE",
                        },
                        {
                            number: "02",
                            title: "COLLECTIONS",
                            description: "Create and organize your collections.",
                            status: "NEXT MODULE",
                        },
                        {
                            number: "03",
                            title: "ORDERS",
                            description: "View orders and verify payments.",
                            status: "NEXT MODULE",
                        },
                        {
                            number: "04",
                            title: "STORE SETTINGS",
                            description: "Manage UPI ID and payment QR code.",
                            status: "NEXT MODULE",
                        },
                    ].map((item) => (
                        <div
                            key={item.number}
                            onClick={() => {
                                if (item.title === "PRODUCTS") {
                                    router.push("/admin/dashboard/products");
                                }

                                if (item.title === "COLLECTIONS") {
                                    router.push("/admin/dashboard/collections");
                                }
                                if (item.title === "ORDERS") {
                                    router.push("/admin/dashboard/orders");
                                }
                                if (item.title === "STORE SETTINGS") {
                                    router.push("/admin/dashboard/settings");
                                }
                            }}
                            className={`border border-[#d4d4cb] bg-[#e3e3da] p-6 transition hover:border-[#171815] hover:bg-[#d4d4cb] ${item.title === "PRODUCTS" ||
                                item.title === "COLLECTIONS" ||
                                item.title === "ORDERS" ||
                                item.title === "STORE SETTINGS"
                                ? "cursor-pointer"
                                : ""
                                }`}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-black text-[#171815]">
                                    <span className="text-[#c8ff00]">/</span> {item.number}
                                </span>

                                <span className="text-[8px] font-black tracking-widest text-[#66665e]">
                                    {item.status}
                                </span>
                            </div>

                            <h4 className="mt-9 text-xl font-black tracking-tight text-[#171815]">
                                {item.title}
                            </h4>

                            <p className="mt-3 min-h-10 text-xs leading-6 text-[#55564f]">
                                {item.description}
                            </p>
                        </div>
                    ))}

                </div>

                {/* Footer */}
                <div className="mt-16 border-t border-[#d4d4cb] pt-6">
                    <div className="flex flex-wrap justify-between gap-3 text-[9px] font-bold tracking-[0.15em] text-[#66665e]">
                        <p>URBAN AURA CLOTHING © 2026</p>
                        <p>ADMIN CONTROL PANEL</p>
                    </div>
                </div>

            </div>
        </main>
    );
}
