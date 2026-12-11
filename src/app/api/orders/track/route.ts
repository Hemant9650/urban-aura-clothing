
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phone = String(body.phone || "").trim();

    if (!/^\d{10}$/.test(phone)) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }

    const { data: orders, error } = await supabaseAdmin
      .from("orders")
      .select("id, payment_status, order_status, created_at, total_amount")
      .eq("phone", phone)
      .order("created_at", { ascending: false })
      .limit(10);

    if (error) throw error;

    const ordersWithItems = await Promise.all(
      (orders || []).map(async (order) => {
        const { data: items, error: itemsError } = await supabaseAdmin
          .from("order_items")
          .select("product_name, size, color, quantity, price")
          .eq("order_id", order.id);

        if (itemsError) throw itemsError;

        return {
          ...order,
          items: items || [],
        };
      })
    );

    return NextResponse.json({
      success: true,
      orders: ordersWithItems,
    });
  } catch (error) {
    console.error("Order tracking error:", error);

    return NextResponse.json(
      { error: "Unable to track orders. Please try again." },
      { status: 500 }
    );
  }
}
