
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type OrderItem = {
    id: string;
    product_name: string;
    size: string | null;
    color: string | null;
    quantity: number;
    price: number;
};

type Order = {
    id: string;
    customer_name: string;
    phone: string;
    address: string;
    total_amount: number;
    transaction_id: string | null;
    payment_screenshot: string | null;
    payment_status: string;
    order_status: string;
    created_at: string;
    items: OrderItem[];
    screenshotUrl?: string;
};

export default function OrdersPage() {
    const router = useRouter();

    const [orders, setOrders] = useState<Order[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [updating, setUpdating] = useState("");

    useEffect(() => {
        let active = true;

        const loadOrders = async () => {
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

            const { data: orderData, error: orderError } =
                await supabase
                    .from("orders")
                    .select("*")
                    .order("created_at", { ascending: false });

            if (!active) return;

            if (orderError) {
                setError("Unable to load orders. Please check database permissions.");
                setLoading(false);
                return;
            }

            if (!orderData || orderData.length === 0) {
                setOrders([]);
                setLoading(false);
                return;
            }

            const orderIds = orderData.map((order) => order.id);

            const { data: itemData, error: itemError } =
                await supabase
                    .from("order_items")
                    .select("*")
                    .in("order_id", orderIds);

            if (!active) return;

            if (itemError) {
                setError("Orders loaded, but order items could not be loaded.");
            }

            const formattedOrders: Order[] = await Promise.all(
                orderData.map(async (order) => {
                    let screenshotUrl = "";

                    if (order.payment_screenshot) {
                        if (order.payment_screenshot.startsWith("http")) {
                            screenshotUrl = order.payment_screenshot;
                        } else {
                            const { data } = await supabase.storage
                                .from("payment-screenshots")
                                .createSignedUrl(order.payment_screenshot, 3600);

                            screenshotUrl = data?.signedUrl || "";
                        }
                    }

                    return {
                        ...order,
                        items: (itemData || []).filter(
                            (item) => item.order_id === order.id
                        ),
                        screenshotUrl,
                    };
                })
            );

            if (!active) return;

            setOrders(formattedOrders);
            setLoading(false);
        };

        loadOrders();

        return () => {
            active = false;
        };
    }, [router]);

    // Payment status can only be changed while it is pending.
    const updatePaymentStatus = async (
        orderId: string,
        status: "verified" | "rejected"
    ) => {
        const currentOrder = orders.find((order) => order.id === orderId);

        if (!currentOrder || currentOrder.payment_status !== "pending") {
            return;
        }

        setUpdating(orderId);
        setError("");

        const { data, error } = await supabase
            .from("orders")
            .update({ payment_status: status })
            .eq("id", orderId)
            .eq("payment_status", "pending")
            .select("id")
            .maybeSingle();

        if (error) {
            setError("Unable to update payment status: " + error.message);
            setUpdating("");
            return;
        }

        if (!data) {
            setError("This payment has already been processed. Please refresh the page.");
            setUpdating("");
            return;
        }

        setOrders((previous) =>
            previous.map((order) =>
                order.id === orderId
                    ? { ...order, payment_status: status }
                    : order
            )
        );

        setUpdating("");
    };


    const updateOrderStatus = async (
        orderId: string,
        status: string
    ) => {
        const currentOrder = orders.find((order) => order.id === orderId);

        if (!currentOrder) return;

        // Unverified or rejected payments cannot be processed or shipped.
        if (
            currentOrder.payment_status !== "verified" &&
            !["pending", "cancelled"].includes(status)
        ) {
            setError(
                "Payment must be verified before this order can be processed or shipped."
            );
            return;
        }

        setUpdating(orderId);
        setError("");

        const { error } = await supabase
            .from("orders")
            .update({ order_status: status })
            .eq("id", orderId);

        if (error) {
            setError("Unable to update order status: " + error.message);
            setUpdating("");
            return;
        }

        setOrders((previous) =>
            previous.map((order) =>
                order.id === orderId
                    ? { ...order, order_status: status }
                    : order
            )
        );

        setUpdating("");
    };


    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.replace("/admin");
    };

    if (loading) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-[#eeeee8]">
                <p className="text-xs font-black tracking-[0.25em] text-[#171815]">
                    LOADING ORDERS...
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
                            ORDER MANAGEMENT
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

            <div className="mx-auto max-w-[1500px] px-5 py-10 md:px-10 md:py-14">

                {/* Page heading */}
                <div className="mb-10">
                    <p className="mb-3 text-[10px] font-black tracking-[0.3em]">
                        <span className="text-[#c8ff00]">●</span> CONTROL CENTER / 003
                    </p>

                    <h2 className="text-4xl font-black tracking-[-0.07em] md:text-6xl">
                        ORDERS<span className="text-[#c8ff00]">.</span>
                    </h2>

                    <p className="mt-4 text-sm text-[#66665e]">
                        Manage customer orders and verify payments.
                    </p>
                </div>

                {/* Statistics */}
                <div className="mb-10 grid gap-4 sm:grid-cols-3">
                    <div className="bg-[#171815] p-6 text-white">
                        <p className="text-[10px] font-bold tracking-widest text-white/60">
                            TOTAL ORDERS
                        </p>

                        <h3 className="mt-4 text-4xl font-black text-[#c8ff00]">
                            {orders.length}
                        </h3>
                    </div>

                    <div className="bg-[#e3e3da] p-6">
                        <p className="text-[10px] font-bold tracking-widest text-[#55564f]">
                            PENDING PAYMENTS
                        </p>

                        <h3 className="mt-4 text-4xl font-black">
                            {orders.filter(
                                (order) => order.payment_status === "pending"
                            ).length}
                        </h3>
                    </div>

                    <div className="bg-[#c8ff00] p-6">
                        <p className="text-[10px] font-bold tracking-widest">
                            VERIFIED PAYMENTS
                        </p>

                        <h3 className="mt-4 text-4xl font-black">
                            {orders.filter(
                                (order) => order.payment_status === "verified"
                            ).length}
                        </h3>
                    </div>
                </div>

                {error && (
                    <div className="mb-6 border border-red-300 bg-red-50 p-4 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {/* Orders list */}
                <div className="mb-6 flex items-center justify-between">
                    <h3 className="text-2xl font-black tracking-tight">
                        ALL ORDERS<span className="text-[#c8ff00]">.</span>
                    </h3>

                    <button
                        onClick={() => window.location.reload()}
                        className="border border-[#171815] px-4 py-2 text-[10px] font-black tracking-widest hover:bg-[#d4d4cb]"
                    >
                        REFRESH ↻
                    </button>
                </div>

                {orders.length === 0 ? (
                    <div className="border border-[#d4d4cb] bg-[#e3e3da] px-5 py-16 text-center">
                        <h3 className="text-2xl font-black">
                            NO ORDERS YET.
                        </h3>

                        <p className="mt-3 text-sm text-[#66665e]">
                            Customer orders will appear here.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {orders.map((order) => (
                            <div
                                key={order.id}
                                className="border border-[#d4d4cb] bg-[#e3e3da] p-5 md:p-7"
                            >

                                {/* Order header */}
                                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#d4d4cb] pb-5">
                                    <div>
                                        <p className="text-[9px] font-black tracking-widest text-[#66665e]">
                                            ORDER ID
                                        </p>

                                        <p className="mt-2 break-all text-sm font-bold">
                                            {order.id}
                                        </p>

                                        <p className="mt-2 text-xs text-[#66665e]">
                                            {new Date(order.created_at).toLocaleString("en-IN")}
                                        </p>
                                    </div>

                                    <div className="text-right">
                                        <p className="text-[9px] font-black tracking-widest text-[#66665e]">
                                            TOTAL AMOUNT
                                        </p>

                                        <p className="mt-2 text-3xl font-black">
                                            ₹{Number(order.total_amount).toLocaleString("en-IN")}
                                        </p>
                                    </div>
                                </div>

                                {/* Customer details */}
                                <div className="grid gap-6 py-6 md:grid-cols-2">
                                    <div>
                                        <p className="mb-3 text-[10px] font-black tracking-widest text-[#66665e]">
                                            CUSTOMER DETAILS
                                        </p>

                                        <p className="text-lg font-black">
                                            {order.customer_name}
                                        </p>

                                        <p className="mt-2 text-sm">
                                            {order.phone}
                                        </p>

                                        <p className="mt-2 text-sm leading-6 text-[#55564f]">
                                            {order.address}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="mb-3 text-[10px] font-black tracking-widest text-[#66665e]">
                                            PAYMENT DETAILS
                                        </p>

                                        <p className="text-sm">
                                            <span className="font-bold">
                                                Transaction ID:
                                            </span>{" "}
                                            {order.transaction_id || "Not provided"}
                                        </p>

                                        <div className="mt-4">
                                            <p className="mb-2 text-xs font-bold">
                                                Payment Screenshot
                                            </p>

                                            {order.screenshotUrl ? (
                                                <a
                                                    href={order.screenshotUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="inline-block bg-[#171815] px-4 py-3 text-[10px] font-black tracking-widest text-[#c8ff00] hover:bg-[#c8ff00] hover:text-[#171815]"
                                                >
                                                    VIEW SCREENSHOT ↗
                                                </a>
                                            ) : (
                                                <p className="text-xs text-[#66665e]">
                                                    No screenshot available
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Order items */}
                                <div className="border-t border-[#d4d4cb] py-5">
                                    <p className="mb-4 text-[10px] font-black tracking-widest text-[#66665e]">
                                        ORDER ITEMS
                                    </p>

                                    {order.items.length === 0 ? (
                                        <p className="text-xs text-[#66665e]">
                                            No item details available.
                                        </p>
                                    ) : (
                                        <div className="space-y-3">
                                            {order.items.map((item) => (
                                                <div
                                                    key={item.id}
                                                    className="flex flex-wrap justify-between gap-3 text-sm"
                                                >
                                                    <div>
                                                        <p className="font-bold">
                                                            {item.product_name}
                                                        </p>

                                                        <p className="mt-1 text-xs text-[#66665e]">
                                                            Size: {item.size || "-"} | Color: {item.color || "-"} | Qty: {item.quantity}
                                                        </p>
                                                    </div>

                                                    <p className="font-black">
                                                        ₹{Number(item.price).toLocaleString("en-IN")} × {item.quantity}
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Payment verification */}
                                <div className="grid gap-5 border-t border-[#d4d4cb] pt-6 md:grid-cols-2">
                                    <div>
                                        <p className="mb-3 text-[10px] font-black tracking-widest">
                                            PAYMENT STATUS
                                        </p>

                                        <p className="mb-4 text-xs font-bold uppercase">
                                            CURRENT: {order.payment_status}
                                        </p>

                                        {order.payment_status === "pending" ? (
                                            <div className="flex flex-wrap gap-2">
                                                <button
                                                    disabled={updating === order.id}
                                                    onClick={() =>
                                                        updatePaymentStatus(order.id, "verified")
                                                    }
                                                    className="bg-[#171815] px-4 py-3 text-[10px] font-black tracking-widest text-[#c8ff00] transition hover:bg-[#c8ff00] hover:text-[#171815] disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    VERIFY PAYMENT
                                                </button>

                                                <button
                                                    disabled={updating === order.id}
                                                    onClick={() =>
                                                        updatePaymentStatus(order.id, "rejected")
                                                    }
                                                    className="border border-red-700 px-4 py-3 text-[10px] font-black tracking-widest text-red-700 transition hover:bg-red-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    REJECT PAYMENT
                                                </button>
                                            </div>
                                        ) : (
                                            <p className="border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-xs font-black uppercase tracking-widest">
                                                PAYMENT {order.payment_status.toUpperCase()}
                                                {" — LOCKED"}
                                            </p>
                                        )}
                                    </div>

                                    {/* Order status */}
                                    <div>
                                        <p className="mb-3 text-[10px] font-black tracking-widest">
                                            ORDER STATUS
                                        </p>

                                        <p className="mb-4 text-xs font-bold uppercase">
                                            CURRENT: {order.order_status}
                                        </p>


                                        <select
                                            value={order.order_status}
                                            disabled={updating === order.id}
                                            onChange={(event) =>
                                                updateOrderStatus(order.id, event.target.value)
                                            }
                                            className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-xs font-bold outline-none focus:border-[#171815]"
                                        >
                                            <option value="pending">Pending</option>

                                            {order.payment_status === "verified" ? (
                                                <>
                                                    <option value="processing">Processing</option>
                                                    <option value="shipped">Shipped</option>
                                                    <option value="delivered">Delivered</option>
                                                </>
                                            ) : null}

                                            <option value="cancelled">Cancelled</option>
                                        </select>

                                        {order.payment_status === "pending" && (
                                            <p className="mt-3 text-xs font-bold text-red-700">
                                                Verify payment before processing or shipping this order.
                                            </p>
                                        )}

                                    </div>
                                </div>

                                {updating === order.id && (
                                    <p className="mt-4 text-xs font-bold text-[#66665e]">
                                        UPDATING...
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {/* Footer */}
                <div className="mt-16 border-t border-[#d4d4cb] pt-6">
                    <div className="flex flex-wrap justify-between gap-3 text-[9px] font-bold tracking-[0.15em] text-[#66665e]">
                        <p>URBAN AURA CLOTHING © 2026</p>
                        <p>ORDER MANAGEMENT PANEL</p>
                    </div>
                </div>

            </div>
        </main>
    );
}
