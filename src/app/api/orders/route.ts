
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let screenshotPath: string | null = null;
  let orderId: string | null = null;

  try {
    const formData = await request.formData();

    const customerName = String(formData.get("customerName") || "").trim();
    const customerPhone = String(formData.get("customerPhone") || "").trim();
    const customerAddress = String(formData.get("customerAddress") || "").trim();
    const transactionId = String(formData.get("transactionId") || "").trim();
    const cartValue = String(formData.get("cart") || "");
    const screenshot = formData.get("paymentScreenshot");

    if (!customerName || !customerAddress || !/^\d{10}$/.test(customerPhone)) {
      return NextResponse.json(
        { error: "Please enter valid customer details." },
        { status: 400 }
      );
    }

    if (!transactionId || !cartValue || !(screenshot instanceof File)) {
      return NextResponse.json(
        { error: "Transaction ID, cart and payment screenshot are required." },
        { status: 400 }
      );
    }

    if (screenshot.size === 0 || screenshot.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Screenshot must be between 1 byte and 5 MB." },
        { status: 400 }
      );
    }

    const allowedTypes: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };

    const extension = allowedTypes[screenshot.type];

    if (!extension) {
      return NextResponse.json(
        { error: "Only JPG, PNG and WEBP screenshots are allowed." },
        { status: 400 }
      );
    }

    let cart: {
      productId: string;
      size: string;
      color: string;
      quantity: number;
    }[];

    try {
      cart = JSON.parse(cartValue);
    } catch {
      return NextResponse.json(
        { error: "Invalid cart data." },
        { status: 400 }
      );
    }

    if (!Array.isArray(cart) || cart.length === 0 || cart.length > 50) {
      return NextResponse.json(
        { error: "Your cart is empty or invalid." },
        { status: 400 }
      );
    }

    for (const item of cart) {
      if (
        !item ||
        typeof item.productId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.productId) ||
        typeof item.size !== "string" ||
        typeof item.color !== "string" ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 10
      ) {
        return NextResponse.json(
          { error: "Invalid product or quantity in cart." },
          { status: 400 }
        );
      }
    }

    const productIds = [...new Set(cart.map((item) => item.productId))];

    const { data: products, error: productError } = await supabaseAdmin
      .from("products")
      .select("id, name, price, is_visible")
      .in("id", productIds)
      .eq("is_visible", true);

    if (productError) throw productError;

    if (!products || products.length !== productIds.length) {
      return NextResponse.json(
        { error: "One or more products are unavailable." },
        { status: 400 }
      );
    }

    const productMap = new Map(products.map((product) => [product.id, product]));

    const orderItems = cart.map((item) => {
      const product = productMap.get(item.productId)!;

      return {
        product_id: product.id,
        product_name: product.name,
        size: item.size,
        color: item.color,
        quantity: item.quantity,
        price: product.price,
      };
    });

    const totalAmount = orderItems.reduce(
      (total, item) => total + Number(item.price) * item.quantity,
      0
    );

    const filePath = `orders/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from("payment-screenshots")
      .upload(filePath, screenshot, {
        contentType: screenshot.type,
        upsert: false,
      });

    if (uploadError) throw uploadError;

    screenshotPath = filePath;

    const { data: order, error: orderError } = await supabaseAdmin
      .from("orders")
      .insert({
        customer_name: customerName,
        phone: customerPhone,
        address: customerAddress,
        total_amount: totalAmount,
        transaction_id: transactionId,
        payment_screenshot: screenshotPath,
        payment_status: "pending",
        order_status: "pending",
      })
      .select("id")
      .single();

    if (orderError) throw orderError;

    orderId = order.id;

    const { error: itemsError } = await supabaseAdmin
      .from("order_items")
      .insert(
        orderItems.map((item) => ({
          ...item,
          order_id: order.id,
        }))
      );

    if (itemsError) throw itemsError;

    return NextResponse.json(
      {
        success: true,
        orderId: order.id,
        message: "Order submitted. Payment verification is pending.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Order submission error:", error);

    if (orderId) {
      await supabaseAdmin.from("orders").delete().eq("id", orderId);
    }

    if (screenshotPath) {
      await supabaseAdmin.storage
        .from("payment-screenshots")
        .remove([screenshotPath]);
    }

    return NextResponse.json(
      { error: "Unable to submit your order. Please try again." },
      { status: 500 }
    );
  }
}
