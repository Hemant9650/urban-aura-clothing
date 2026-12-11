
"use client";

import { useState } from "react";

type OrderItem = {
  product_name: string;
  size: string | null;
  color: string | null;
  quantity: number;
  price: number;
};

type Order = {
  id: string;
  payment_status: string;
  order_status: string;
  created_at: string;
  total_amount: number;
  items: OrderItem[];
};

export default function TrackOrder() {
  const [phone, setPhone] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState("");

  const trackOrders = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!/^\d{10}$/.test(phone)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setLoading(true);
    setError("");
    setSearched(false);
    setOrders([]);

    try {
      const response = await fetch("/api/orders/track", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ phone }),
      });

      const responseText = await response.text();
      let result;

      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(
          "Tracking service is unavailable. Please try again."
        );
      }

      if (!response.ok) {
        throw new Error(result.error || "Unable to find orders.");
      }

      setOrders(result.orders || []);
      setSearched(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const formatStatus = (status: string) =>
    status.charAt(0).toUpperCase() + status.slice(1);

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

  return (
    <main className="min-h-screen bg-[#eeeee8] px-5 py-10 text-[#171815] md:px-10">
      <div className="mx-auto max-w-3xl">
        <a
          href="/"
          className="text-sm font-bold tracking-wider hover:opacity-60"
        >
          ← URBAN AURA
        </a>

        <div className="mt-16 text-center">
          <p className="text-xs font-bold tracking-[0.3em] text-[#737951]">
            ORDER UPDATES
          </p>

          <h1 className="mt-4 text-4xl font-black tracking-tight md:text-6xl">
            TRACK YOUR <span className="text-[#737951]">ORDER.</span>
          </h1>

          <p className="mt-4 text-sm text-[#66665f]">
            Enter your registered mobile number to view your orders.
          </p>
        </div>

        <form
          onSubmit={trackOrders}
          className="mx-auto mt-10 max-w-xl border border-[#d4d4cb] bg-[#e3e3da] p-6 md:p-8"
        >
          <label className="text-xs font-bold tracking-widest">
            REGISTERED MOBILE NUMBER
          </label>

          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            value={phone}
            onChange={(e) =>
              setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
            }
            placeholder="Enter 10-digit mobile number"
            className="mt-3 w-full border border-[#c5c5ba] bg-[#eeeee8] px-4 py-4 text-sm outline-none focus:border-[#171815]"
          />

          {error && (
            <p className="mt-3 text-sm font-semibold text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 w-full bg-[#171815] px-6 py-4 text-sm font-bold tracking-widest text-[#c8ff00] transition hover:bg-[#c8ff00] hover:text-[#171815] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "SEARCHING..." : "FIND MY ORDERS →"}
          </button>
        </form>

        {searched && (
          <section className="mt-12">
            <h2 className="text-xl font-black tracking-wide">
              YOUR ORDERS ({orders.length})
            </h2>

            {orders.length === 0 ? (
              <div className="mt-5 border border-[#d4d4cb] bg-[#e3e3da] p-8 text-center">
                <p className="font-bold">NO ORDERS FOUND</p>
                <p className="mt-2 text-sm text-[#66665f]">
                  No orders were found for this mobile number.
                  Please check the number and try again.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-6">
                {orders.map((order, index) => (
                  <div
                    key={order.id}
                    className="border border-[#d4d4cb] bg-[#e3e3da] p-5 md:p-7"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold tracking-widest text-[#737951]">
                          ORDER {orders.length - index}
                        </p>
                        <p className="mt-2 text-sm text-[#66665f]">
                          Placed on {formatDate(order.created_at)}
                        </p>
                      </div>

                      <p className="text-xl font-black">
                        ₹{Number(order.total_amount).toLocaleString("en-IN")}
                      </p>
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-3">
                      <div className="border border-[#d4d4cb] bg-[#eeeee8] p-4">
                        <p className="text-[10px] font-bold tracking-widest text-[#737951]">
                          PAYMENT
                        </p>
                        <p className="mt-2 text-sm font-bold">
                          {formatStatus(order.payment_status)}
                        </p>
                      </div>

                      <div className="border border-[#d4d4cb] bg-[#eeeee8] p-4">
                        <p className="text-[10px] font-bold tracking-widest text-[#737951]">
                          ORDER STATUS
                        </p>
                        <p className="mt-2 text-sm font-bold">
                          {formatStatus(order.order_status)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6">
                      <p className="text-xs font-bold tracking-widest">
                        ORDER ITEMS
                      </p>

                      <div className="mt-3 space-y-3">
                        {order.items.map((item, itemIndex) => (
                          <div
                            key={itemIndex}
                            className="flex justify-between gap-4 border-b border-[#d4d4cb] pb-3 text-sm"
                          >
                            <div>
                              <p className="font-bold">
                                {item.product_name}
                              </p>
                              <p className="mt-1 text-xs text-[#66665f]">
                                {item.size && `Size: ${item.size}`}
                                {item.size && item.color && " / "}
                                {item.color && `Color: ${item.color}`}
                                {" / "}Qty: {item.quantity}
                              </p>
                            </div>

                            <p className="shrink-0 font-semibold">
                              ₹
                              {(
                                Number(item.price) * item.quantity
                              ).toLocaleString("en-IN")}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {order.order_status === "cancelled" && (
                      <p className="mt-5 border border-red-300 bg-red-50 p-3 text-sm font-bold text-red-700">
                        THIS ORDER HAS BEEN CANCELLED.
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        <p className="mt-16 text-center text-[10px] font-bold tracking-[0.2em] text-[#737951]">
          URBAN AURA CLOTHING © 2026
        </p>
      </div>
    </main>
  );
}
