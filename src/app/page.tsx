
"use client";

import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

const fallbackImages: Record<string, string> = {
  "oversized-essential-tee":
    "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900",
  "urban-utility-jacket":
    "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=900",
  "minimal-street-hoodie":
    "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=900",
  "relaxed-fit-shirt":
    "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=900",
};

type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  image: string;
  images: string[];
  tag: string;
  description: string;
  sizes: string[];
  colors: string[];
  stock: number;
};

type CartItem = Product & {
  size: string;
  color: string;
  quantity: number;
};


const getColorHex = (color: string): string => {
  const value = color.trim();

  if (!value) return "transparent";

  if (
    typeof CSS !== "undefined" &&
    CSS.supports("color", value)
  ) {
    return value;
  }

  return "transparent";
};


export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [transactionId, setTransactionId] = useState("");
  const [paymentScreenshot, setPaymentScreenshot] =
    useState<File | null>(null);
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [paymentError, setPaymentError] = useState("");

  const [orderSuccessOpen, setOrderSuccessOpen] = useState(false);
  const [successOrderId, setSuccessOrderId] = useState("");

  const [upiId, setUpiId] = useState("");
  const [upiQrUrl, setUpiQrUrl] = useState("");

  const [selectedProduct, setSelectedProduct] =
    useState<Product | null>(null);

  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  // Fetch products from Supabase
  useEffect(() => {
    const fetchProducts = async () => {
      const { data, error } = await supabase
        .from("products")
        .select(
          "id, name, slug, price, images, category, tag, description, sizes, colors, stock"
        )
        .eq("is_visible", true)
        .order("display_order", { ascending: true });

      if (error) {
        console.error("Supabase error message:", error.message);
        console.error("Supabase error code:", error.code);
        console.error("Supabase error details:", error.details);
        console.error("Supabase error hint:", error.hint);

        setProductsError(error.message);
        setProductsLoading(false);
        return;
      }

      const formattedProducts: Product[] = (data || []).map((item) => {
        const images = Array.isArray(item.images)
          ? item.images.filter(Boolean)
          : [];

        const image =
          images[0] ||
          fallbackImages[item.slug] ||
          fallbackImages["oversized-essential-tee"];

        return {
          id: item.id,
          name: item.name,
          category: item.category || "URBAN AURA",
          price: Number(item.price),
          image,
          images: images.length > 0 ? images : [image],
          tag: item.tag || "NEW DROP",
          description: item.description || "",
          sizes: Array.isArray(item.sizes) ? item.sizes : [],
          colors: Array.isArray(item.colors) ? item.colors : [],
          stock: Number(item.stock || 0),
        };
      });

      setProducts(formattedProducts);
      setProductsLoading(false);
    };

    fetchProducts();
  }, []);

  // Fetch UPI payment settings from Supabase
  useEffect(() => {
    const fetchStoreSettings = async () => {
      const { data, error } = await supabase
        .from("store_settings")
        .select("upi_id, upi_qr_url")
        .eq("id", 1)
        .maybeSingle();

      if (error) {
        console.error("Store settings error:", error.message);
        return;
      }

      if (data) {
        setUpiId(data.upi_id || "");
        setUpiQrUrl(data.upi_qr_url || "");
      }
    };

    fetchStoreSettings();
  }, []);

  const cartCount = cart.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  const total = cart.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  const hasPaymentMethod = Boolean(
    upiId.trim() || upiQrUrl.trim()
  );

  // Safely open product and prepare its image gallery
  const openProduct = (product: Product) => {
    const safeImages =
      Array.isArray(product.images) && product.images.length > 0
        ? product.images.filter(Boolean)
        : [product.image];

    setSelectedProduct({
      ...product,
      images: safeImages.length > 0 ? safeImages : [product.image],
    });

    setSelectedSize(product.sizes?.[0] || "");
    setSelectedColor(product.colors?.[0] || "");
    setSelectedImageIndex(0);
  };

  // Safe product images for the selected product
  const productImages =
    selectedProduct &&
    Array.isArray(selectedProduct.images) &&
    selectedProduct.images.length > 0
      ? selectedProduct.images.filter(Boolean)
      : selectedProduct
        ? [selectedProduct.image]
        : [];

  // Add product to cart with stock validation
  const addToCart = (product: Product) => {
    if (product.stock <= 0) return;
    if (!selectedSize || !selectedColor) return;

    setCart((oldCart) => {
      const currentQuantity = oldCart
        .filter((item) => item.id === product.id)
        .reduce((sum, item) => sum + item.quantity, 0);

      if (currentQuantity >= product.stock) {
        return oldCart;
      }

      const existing = oldCart.find(
        (item) =>
          item.id === product.id &&
          item.size === selectedSize &&
          item.color === selectedColor
      );

      if (existing) {
        return oldCart.map((item) =>
          item.id === product.id &&
          item.size === selectedSize &&
          item.color === selectedColor
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...oldCart,
        {
          ...product,
          size: selectedSize,
          color: selectedColor,
          quantity: 1,
        },
      ];
    });

    setSelectedProduct(null);
  };

  // Update cart quantity with stock validation
  const updateQuantity = (
    id: string,
    size: string,
    color: string,
    change: number
  ) => {
    setCart((oldCart) => {
      const currentItem = oldCart.find(
        (item) =>
          item.id === id &&
          item.size === size &&
          item.color === color
      );

      if (!currentItem) return oldCart;

      if (change > 0) {
        const currentProductQuantity = oldCart
          .filter((item) => item.id === id)
          .reduce((sum, item) => sum + item.quantity, 0);

        if (currentProductQuantity >= currentItem.stock) {
          return oldCart;
        }
      }

      return oldCart
        .map((item) =>
          item.id === id &&
          item.size === size &&
          item.color === color
            ? { ...item, quantity: item.quantity + change }
            : item
        )
        .filter((item) => item.quantity > 0);
    });
  };

  const removeItem = (
    id: string,
    size: string,
    color: string
  ) => {
    setCart((oldCart) =>
      oldCart.filter(
        (item) =>
          !(
            item.id === id &&
            item.size === size &&
            item.color === color
          )
      )
    );
  };

  return (
    <main className="min-h-screen bg-[#eeeee8] text-[#171815]">

      {/* Announcement */}
      <div className="bg-[#c8ff00] px-4 py-2 text-center text-[10px] font-black tracking-[0.25em]">
        NEW SEASON. NEW ENERGY. — FREE SHIPPING ON ORDERS ABOVE ₹1999
      </div>

      {/* Navbar */}
      <nav className="sticky top-0 z-40 border-b border-black/10 bg-[#eeeee8]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-5 md:px-10">

          <div className="hidden gap-7 text-[10px] font-bold tracking-[0.18em] md:flex">
            <a href="#shop" className="hover:text-lime-700">SHOP</a>
            <a href="#story" className="hover:text-lime-700">OUR STORY</a>
            <a href="#campaign" className="hover:text-lime-700">CAMPAIGN</a>
          </div>

          <a href="#top" className="text-center">
            <div className="text-2xl font-black tracking-[-0.09em] md:text-3xl">
              URBAN<span className="text-lime-600">.</span>AURA
            </div>
            <div className="text-[8px] font-bold tracking-[0.45em]">
              CLOTHING
            </div>
          </a>

          <div className="flex items-center gap-4">
            <a
              href="/track"
              className="text-[10px] font-black tracking-[0.12em] transition hover:text-lime-700"
            >
              TRACK MY ORDER
            </a>

            <button
              onClick={() => setCartOpen(true)}
              className="cursor-pointer text-[10px] font-black tracking-[0.15em] hover:text-lime-700"
            >
              BAG ({cartCount})
            </button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section id="top" className="relative overflow-hidden bg-[#171815] text-[#eeeee8]">
        <div className="mx-auto grid min-h-[650px] max-w-[1500px] md:grid-cols-2">

          <div className="relative z-10 flex flex-col justify-center px-6 py-20 md:px-14 lg:px-20">
            <div className="mb-8 flex items-center gap-3 text-[10px] font-bold tracking-[0.3em] text-[#c8ff00]">
              <span className="h-2 w-2 rounded-full bg-[#c8ff00]" />
              INDEPENDENT STREETWEAR — EST. 2026
            </div>

            <h1 className="text-[clamp(4.5rem,10vw,9.5rem)] font-black leading-[0.78] tracking-[-0.095em]">
              OWN
              <br />
              YOUR
              <br />
              <span className="text-[#c8ff00]">AURA</span>
            </h1>

            <p className="mt-10 max-w-sm text-sm leading-7 text-white/55">
              Not made to fit in. Designed to stand out.
              Discover a new expression of everyday streetwear.
            </p>

            <a
              href="#shop"
              className="mt-9 flex w-fit items-center gap-8 bg-[#c8ff00] px-7 py-4 text-xs font-black tracking-widest text-black transition hover:bg-white"
            >
              EXPLORE COLLECTION <span className="text-xl">↗</span>
            </a>

            <div className="mt-16 text-[9px] font-bold tracking-[0.3em] text-white/35">
              01 / 04 — THE NEW GENERATION
            </div>
          </div>

          <div className="relative min-h-[420px] overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1523398002811-999ca8dec234?w=1400"
              alt="Urban streetwear campaign"
              className="absolute inset-0 h-full w-full object-cover object-center opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#171815] via-transparent to-transparent md:bg-gradient-to-l" />

            <div className="absolute bottom-8 right-8 border border-white/50 px-5 py-4 text-right text-[9px] font-bold tracking-[0.25em] text-white">
              THE ART OF
              <br />
              BEING DIFFERENT
            </div>
          </div>
        </div>

        <div className="absolute right-5 top-1/2 hidden -translate-y-1/2 rotate-90 text-[9px] tracking-[0.4em] text-white/30 lg:block">
          URBAN AURA — CULTURE IN MOTION
        </div>
      </section>

      {/* Marquee */}
      <div className="overflow-hidden border-b border-black/10 bg-[#c8ff00] py-4">
        <div className="flex min-w-max justify-around gap-10 text-sm font-black tracking-[0.15em]">
          {Array.from({ length: 4 }).map((_, i) => (
            <span key={i}>
              NO RULES ✳ NO LIMITS ✳ OWN YOUR SPACE ✳
            </span>
          ))}
        </div>
      </div>

      {/* Story */}
      <section id="story" className="mx-auto grid max-w-[1500px] gap-12 px-6 py-24 md:grid-cols-2 md:px-14 md:py-32">

        <div>
          <p className="mb-5 text-[10px] font-black tracking-[0.3em] text-lime-700">
            [ THE URBAN AURA MINDSET ]
          </p>

          <h2 className="text-5xl font-black leading-[0.9] tracking-[-0.07em] md:text-7xl">
            STYLE IS
            <br />
            YOUR
            <br />
            <span className="text-lime-600">IDENTITY.</span>
          </h2>
        </div>

        <div className="flex flex-col justify-end">
          <p className="max-w-lg text-base leading-8 text-black/60">
            We believe clothing is more than what you wear. It is an attitude,
            a statement and a reflection of who you are. Urban Aura brings
            together clean design and bold street culture.
          </p>

          <div className="mt-9 border-t border-black/20 pt-5 text-[10px] font-black tracking-[0.25em]">
            LESS ORDINARY. MORE YOU. <span className="float-right">↗</span>
          </div>
        </div>
      </section>

      {/* Products */}
      <section id="shop" className="bg-[#e3e3da] px-5 py-20 md:px-10 md:py-28">
        <div className="mx-auto max-w-[1450px]">

          <div className="mb-12 flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="mb-4 text-[10px] font-black tracking-[0.3em] text-lime-700">
                [ CURATED FOR YOUR EVERYDAY ]
              </p>

              <h2 className="text-5xl font-black tracking-[-0.08em] md:text-7xl">
                THE DROP<span className="text-lime-600">.</span>
              </h2>
            </div>

            <p className="text-[10px] font-bold tracking-[0.2em] text-black/50">
              COLLECTION 001 — 2026
            </p>
          </div>

          <div className="grid grid-cols-1 gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">

            {productsLoading ? (
              <p className="col-span-full py-12 text-center text-xs font-bold tracking-widest">
                LOADING THE DROP...
              </p>
            ) : productsError ? (
              <p className="col-span-full py-12 text-center text-sm">
                {productsError}
              </p>
            ) : products.length === 0 ? (
              <p className="col-span-full py-12 text-center text-sm">
                NO PRODUCTS AVAILABLE.
              </p>
            ) : (
              products.map((product, index) => (
                <article
                  key={product.id}
                  className={`group ${index % 2 === 1 ? "lg:mt-14" : ""}`}
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-[#d4d4cb]">

                    <img
                      src={product.image}
                      alt={product.name}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />

                    <span className="absolute left-3 top-3 bg-[#c8ff00] px-3 py-2 text-[9px] font-black tracking-widest">
                      {product.tag}
                    </span>

                    <button
                      onClick={() => openProduct(product)}
                      className="absolute bottom-3 right-3 flex h-12 w-12 items-center justify-center bg-[#c8ff00] text-2xl font-light text-black transition hover:scale-110 hover:bg-white"
                      aria-label={`Select ${product.name}`}
                    >
                      +
                    </button>
                  </div>

                  <div className="flex items-start justify-between gap-3 pt-4">
                    <div>
                      <p className="mb-2 text-[9px] font-bold tracking-[0.2em] text-black/40">
                        {product.category}
                      </p>
                      <h3 className="text-sm font-black">{product.name}</h3>
                    </div>

                    <p className="text-sm font-black">
                      ₹{product.price.toLocaleString("en-IN")}
                    </p>
                  </div>
                </article>
              ))
            )}

          </div>

          <div className="mt-16 text-center">
            <p className="text-[10px] font-bold tracking-[0.2em] text-black/50">
              MORE DROPS. MORE STORIES. COMING SOON.
            </p>
          </div>
        </div>
      </section>

      {/* Campaign */}
      <section id="campaign" className="relative min-h-[520px] overflow-hidden bg-[#171815]">
        <img
          src="https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=1600"
          alt="Fashion campaign"
          className="absolute inset-0 h-full w-full object-cover opacity-45"
        />

        <div className="absolute inset-0 bg-black/30" />

        <div className="relative mx-auto flex min-h-[520px] max-w-[1450px] flex-col justify-center px-6 py-20 text-white md:px-14">

          <p className="mb-6 text-[10px] font-black tracking-[0.35em] text-[#c8ff00]">
            NOT JUST FASHION. IT'S A MOVEMENT.
          </p>

          <h2 className="text-6xl font-black leading-[0.85] tracking-[-0.08em] md:text-9xl">
            BE
            <br />
            UNEXPECTED<span className="text-[#c8ff00]">.</span>
          </h2>

          <p className="mt-8 max-w-sm text-sm leading-7 text-white/70">
            Break the pattern. Create your own direction.
            This is your space.
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#171815] px-6 pb-8 pt-16 text-white md:px-14">
        <div className="mx-auto max-w-[1450px]">

          <div className="flex flex-col justify-between gap-12 border-b border-white/15 pb-14 md:flex-row">

            <div>
              <h2 className="text-4xl font-black tracking-[-0.09em] md:text-6xl">
                URBAN<span className="text-[#c8ff00]">.</span>AURA
              </h2>

              <p className="mt-3 text-[9px] font-bold tracking-[0.4em] text-white/40">
                CLOTHING — CULTURE IN MOTION
              </p>
            </div>

            <div className="flex gap-14 text-[10px] font-bold tracking-[0.15em]">

              <div className="space-y-4">
                <p className="text-[#c8ff00]">EXPLORE</p>
                <a href="#shop" className="block text-white/60 hover:text-white">SHOP</a>
                <a href="#story" className="block text-white/60 hover:text-white">ABOUT</a>
                <a href="#campaign" className="block text-white/60 hover:text-white">CAMPAIGN</a>
              </div>

              <div className="space-y-4">
                <p className="text-[#c8ff00]">CONNECT</p>
                <a href="https://instagram.com" target="_blank" rel="noreferrer" className="block text-white/60 hover:text-white">INSTAGRAM ↗</a>
                <a href="mailto:hello@urbanaura.com" className="block text-white/60 hover:text-white">EMAIL ↗</a>
              </div>

            </div>
          </div>

          <div className="flex flex-wrap justify-between gap-3 pt-7 text-[9px] font-bold tracking-[0.15em] text-white/35">
            <p>© 2026 URBAN AURA CLOTHING</p>
            <p>DESIGNED TO BE DIFFERENT.</p>
          </div>
        </div>
      </footer>

      {/* Product Details Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setSelectedProduct(null)}
        >
          <div
            className="relative grid max-h-[90vh] w-full max-w-3xl overflow-y-auto bg-[#eeeee8] md:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedProduct(null)}
              className="absolute right-4 top-3 z-10 text-3xl"
              aria-label="Close product details"
            >
              ×
            </button>

            
            {/* Product Image Gallery */}
            <div className="flex flex-col bg-[#d4d4cb] md:h-full">

              {/* Main Image */}
              <div
                className={`relative w-full overflow-hidden ${
                  productImages.length > 1
                    ? "aspect-[3/4]"
                    : "aspect-[3/4] md:aspect-auto md:flex-1 md:min-h-[600px]"
                }`}
              >
                <img
                  src={
                    productImages[selectedImageIndex] ||
                    selectedProduct.image
                  }
                  alt={selectedProduct.name}
                  className="h-full w-full object-cover"
                />

                {/* Previous and Next Buttons */}
                {productImages.length > 1 && (
                  <>
                    <button
                      onClick={() =>
                        setSelectedImageIndex((current) =>
                          current === 0
                            ? productImages.length - 1
                            : current - 1
                        )
                      }
                      aria-label="Previous image"
                      className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[#eeeee8]/90 text-2xl transition hover:bg-[#c8ff00]"
                    >
                      ‹
                    </button>

                    <button
                      onClick={() =>
                        setSelectedImageIndex((current) =>
                          current === productImages.length - 1
                            ? 0
                            : current + 1
                        )
                      }
                      aria-label="Next image"
                      className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-[#eeeee8]/90 text-2xl transition hover:bg-[#c8ff00]"
                    >
                      ›
                    </button>

                    <span className="absolute bottom-3 right-3 bg-[#171815]/80 px-3 py-2 text-[10px] font-bold tracking-widest text-white">
                      {selectedImageIndex + 1} / {productImages.length}
                    </span>
                  </>
                )}
              </div>

              {/* Image Thumbnails */}
              {productImages.length > 1 && (
                <div className="flex gap-3 overflow-x-auto p-4">
                  {productImages.map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      onClick={() => setSelectedImageIndex(index)}
                      aria-label={`View product image ${index + 1}`}
                      className={`h-20 w-16 shrink-0 overflow-hidden border-2 transition ${
                        selectedImageIndex === index
                          ? "border-[#171815] opacity-100"
                          : "border-transparent opacity-60 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={image}
                        alt={`${selectedProduct.name} view ${index + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>


            {/* Product Details */}
            <div className="flex flex-col justify-center p-6 md:p-9">

              <p className="mb-3 text-[9px] font-black tracking-[0.25em] text-lime-700">
                {selectedProduct.category}
              </p>

              <h2 className="text-3xl font-black tracking-tight">
                {selectedProduct.name}
              </h2>

              <p className="mt-4 text-xl font-black">
                ₹{selectedProduct.price.toLocaleString("en-IN")}
              </p>

              {/* Product Description */}
              {selectedProduct.description && (
                <p className="mt-4 text-sm leading-7 text-black/60">
                  {selectedProduct.description}
                </p>
              )}

              {/* Stock Status */}
              <div className="mt-5">
                {selectedProduct.stock > 0 ? (
                  <p className="text-[10px] font-black tracking-widest text-[#737951]">
                    IN STOCK — {selectedProduct.stock} AVAILABLE
                  </p>
                ) : (
                  <p className="text-[10px] font-black tracking-widest text-red-600">
                    OUT OF STOCK
                  </p>
                )}
              </div>

              {/* Sizes */}
              <div className="mt-8">
                <p className="mb-4 text-[10px] font-black tracking-widest">
                  SELECT SIZE — {selectedSize || "NOT SELECTED"}
                </p>

                <div className="flex flex-wrap gap-2">
                  {selectedProduct.sizes.length > 0 ? (
                    selectedProduct.sizes.map((size) => (
                      <button
                        key={size}
                        onClick={() => setSelectedSize(size)}
                        className={`h-11 w-11 border text-xs font-bold transition ${
                          selectedSize === size
                            ? "border-[#171815] bg-[#171815] text-white"
                            : "border-black/20 hover:border-black"
                        }`}
                      >
                        {size}
                      </button>
                    ))
                  ) : (
                    <p className="text-xs text-black/50">
                      NO SIZES AVAILABLE
                    </p>
                  )}
                </div>
              </div>

              {/* Colours */}
              <div className="mt-8">
                <p className="mb-4 text-[10px] font-black tracking-widest">
                  SELECT COLOUR — {selectedColor.toUpperCase() || "NOT SELECTED"}
                </p>

                <div className="flex flex-wrap gap-4">
                  {selectedProduct.colors.length > 0 ? (
                    selectedProduct.colors.map((color) => (
                      <button
                        key={color}
                        onClick={() => setSelectedColor(color)}
                        title={color}
                        aria-label={color}
                        className={`h-9 w-9 rounded-full border-2 transition ${
                          selectedColor === color
                            ? "border-[#171815] ring-2 ring-[#c8ff00] ring-offset-2"
                            : "border-black/20"
                        }`}
                        style={{
                          backgroundColor: getColorHex(color),
                        }}
                      />
                    ))
                  ) : (
                    <p className="text-xs text-black/50">
                      NO COLOURS AVAILABLE
                    </p>
                  )}
                </div>
              </div>

              {/* Add to Bag */}
              <button
                onClick={() => addToCart(selectedProduct)}
                disabled={
                  selectedProduct.stock <= 0 ||
                  !selectedSize ||
                  !selectedColor ||
                  selectedProduct.sizes.length === 0 ||
                  selectedProduct.colors.length === 0
                }
                className="mt-10 w-full bg-[#c8ff00] py-4 text-xs font-black tracking-[0.2em] transition hover:bg-[#171815] hover:text-white disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500 disabled:hover:bg-gray-300 disabled:hover:text-gray-500"
              >
                {selectedProduct.stock <= 0
                  ? "OUT OF STOCK"
                  : "ADD TO BAG — ₹" +
                    selectedProduct.price.toLocaleString("en-IN")}
              </button>

              <p className="mt-4 text-center text-[9px] font-bold tracking-widest text-black/40">
                URBAN AURA — CULTURE IN MOTION
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Details */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4">

          <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto bg-[#eeeee8] p-6 md:p-10">

            <button
              onClick={() => setCheckoutOpen(false)}
              className="absolute right-5 top-4 text-3xl"
            >
              ×
            </button>

            <p className="mb-3 text-[10px] font-black tracking-[0.3em] text-lime-700">
              URBAN AURA — CHECKOUT
            </p>

            <h2 className="text-4xl font-black tracking-tight">
              YOUR DETAILS<span className="text-lime-600">.</span>
            </h2>

            <p className="mt-3 text-sm text-black/50">
              Enter your details for successful delivery.
            </p>

            <form
              className="mt-8 space-y-6"
              onSubmit={(e) => {
                e.preventDefault();
                setCheckoutOpen(false);
                setPaymentOpen(true);
              }}
            >

              <div>
                <label className="mb-2 block text-[10px] font-black tracking-widest">
                  FULL NAME
                </label>

                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full border border-black/20 bg-transparent px-4 py-4 text-sm outline-none focus:border-lime-700"
                />
              </div>

              <div>
                <label className="mb-2 block text-[10px] font-black tracking-widest">
                  MOBILE NUMBER
                </label>

                <input
                  type="tel"
                  required
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full border border-black/20 bg-transparent px-4 py-4 text-sm outline-none focus:border-lime-700"
                />
              </div>

              <div>
                <label className="mb-2 block text-[10px] font-black tracking-widest">
                  DELIVERY ADDRESS
                </label>

                <textarea
                  required
                  rows={4}
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="House number, street, area, city, state, PIN code"
                  className="w-full resize-none border border-black/20 bg-transparent px-4 py-4 text-sm outline-none focus:border-lime-700"
                />
              </div>

              <div className="border-t border-black/15 pt-5">
                <div className="flex justify-between text-sm font-black">
                  <span>ORDER TOTAL</span>
                  <span>₹{total.toLocaleString("en-IN")}</span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-[#c8ff00] py-4 text-xs font-black tracking-[0.2em] transition hover:bg-[#171815] hover:text-white"
              >
                CONTINUE TO PAYMENT ↗
              </button>

            </form>
          </div>
        </div>
      )}

      {/* UPI Payment */}
      {paymentOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-4">

          <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto bg-[#eeeee8] p-6 md:p-10">

            <button
              onClick={() => setPaymentOpen(false)}
              className="absolute right-5 top-4 text-3xl"
            >
              ×
            </button>

            <p className="mb-3 text-[10px] font-black tracking-[0.3em] text-lime-700">
              URBAN AURA — PAYMENT
            </p>

            <h2 className="text-4xl font-black tracking-tight">
              COMPLETE PAYMENT<span className="text-lime-600">.</span>
            </h2>

            <div className="mt-7 border border-black/15 p-5">
              <p className="text-[10px] font-black tracking-widest">
                TOTAL AMOUNT TO PAY
              </p>

              <p className="mt-2 text-3xl font-black">
                ₹{total.toLocaleString("en-IN")}
              </p>
            </div>

            {/* Payment Methods */}
            <div className="mt-8">
              <p className="mb-4 text-[10px] font-black tracking-widest">
                PAY USING UPI
              </p>

              {upiQrUrl && (
                <div className="flex flex-col items-center border border-black/15 bg-[#e3e3da] p-5">
                  <p className="mb-4 text-[10px] font-black tracking-widest">
                    SCAN QR CODE TO PAY
                  </p>

                  <div className="bg-white p-3">
                    <img
                      src={upiQrUrl}
                      alt="Urban Aura UPI Payment QR Code"
                      className="h-52 w-52 object-contain sm:h-56 sm:w-56"
                    />
                  </div>

                  <p className="mt-4 text-xs text-black/50">
                    Scan using any UPI payment app.
                  </p>
                </div>
              )}

              {upiId.trim() && (
                <div className="mt-4 border border-black/15 bg-[#e3e3da] p-5">
                  <p className="text-[10px] font-black tracking-widest text-black/50">
                    {upiQrUrl ? "ALTERNATIVE PAYMENT METHOD" : "YOUR UPI ID"}
                  </p>

                  <p className="mt-3 break-all text-lg font-black">
                    {upiId}
                  </p>

                  <p className="mt-2 text-xs leading-6 text-black/50">
                    Open any UPI payment app and pay using this UPI ID.
                  </p>
                </div>
              )}

              {!hasPaymentMethod && (
                <div className="border border-red-300 bg-red-50 p-5">
                  <p className="text-xs font-black tracking-widest text-red-700">
                    PAYMENT DETAILS UNAVAILABLE
                  </p>

                  <p className="mt-2 text-sm leading-6 text-red-700">
                    Online payment is currently unavailable. Please contact the store
                    before placing your order.
                  </p>
                </div>
              )}
            </div>

            {/* Payment Form */}
            <form
              className="mt-8 space-y-6"
              onSubmit={async (e) => {
                e.preventDefault();

                if (paymentSubmitting) return;

                if (!hasPaymentMethod) {
                  setPaymentError(
                    "Payment details are unavailable. Please contact the store."
                  );
                  return;
                }

                if (!paymentScreenshot) {
                  setPaymentError("Please upload your payment screenshot.");
                  return;
                }

                setPaymentSubmitting(true);
                setPaymentError("");

                try {
                  const formData = new FormData();

                  formData.append("customerName", customerName);
                  formData.append("customerPhone", customerPhone);
                  formData.append("customerAddress", customerAddress);
                  formData.append("transactionId", transactionId);

                  formData.append(
                    "cart",
                    JSON.stringify(
                      cart.map((item) => ({
                        productId: item.id,
                        size: item.size,
                        color: item.color,
                        quantity: item.quantity,
                      }))
                    )
                  );

                  formData.append("paymentScreenshot", paymentScreenshot);

                  const response = await fetch("/api/orders", {
                    method: "POST",
                    body: formData,
                  });

                  const result = await response.json();

                  if (!response.ok) {
                    throw new Error(result.error || "Order submission failed.");
                  }

                  setSuccessOrderId(result.orderId || "");
                  setOrderSuccessOpen(true);

                  setPaymentOpen(false);
                  setTransactionId("");
                  setPaymentScreenshot(null);
                  setCart([]);
                  setCustomerName("");
                  setCustomerPhone("");
                  setCustomerAddress("");

                  if (fileInputRef.current) {
                    fileInputRef.current.value = "";
                  }
                } catch (error) {
                  console.error("Checkout error:", error);

                  setPaymentError(
                    error instanceof Error
                      ? error.message
                      : "Unable to submit your order. Please try again."
                  );
                } finally {
                  setPaymentSubmitting(false);
                }
              }}
            >

              <div>
                <label className="mb-2 block text-[10px] font-black tracking-widest">
                  UPI TRANSACTION ID
                </label>

                <input
                  type="text"
                  required
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="Enter UPI transaction ID"
                  className="w-full border border-black/20 bg-transparent px-4 py-4 text-sm outline-none focus:border-lime-700"
                />
              </div>

              <div>
                <label className="mb-2 block text-[10px] font-black tracking-widest">
                  PAYMENT SCREENSHOT
                </label>

                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    required
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) =>
                      setPaymentScreenshot(e.target.files?.[0] || null)
                    }
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="group w-full border border-dashed border-lime-700/50 bg-[#e3e3da] px-5 py-8 text-center transition duration-300 hover:border-[#171815] hover:bg-[#d4d4cb]"
                  >
                    <div className="mx-auto flex h-14 w-14 items-center justify-center bg-[#c8ff00] text-[#171815] transition group-hover:scale-110">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="26"
                        height="26"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M12 16V4" />
                        <path d="m7 9 5-5 5 5" />
                        <path d="M20 16.5v2A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-2" />
                      </svg>
                    </div>

                    <p className="mt-5 text-xs font-black tracking-[0.18em]">
                      {paymentScreenshot
                        ? "SCREENSHOT SELECTED"
                        : "UPLOAD PAYMENT SCREENSHOT"}
                    </p>

                    <p className="mt-2 text-xs text-black/50">
                      {paymentScreenshot
                        ? paymentScreenshot.name
                        : "Click to browse your files"}
                    </p>

                    <span className="mt-5 inline-block border border-[#171815] px-5 py-3 text-[9px] font-black tracking-[0.2em] transition group-hover:bg-[#171815] group-hover:text-white">
                      {paymentScreenshot ? "CHANGE FILE" : "CHOOSE FILE ↗"}
                    </span>

                    <p className="mt-4 text-[9px] font-bold tracking-widest text-black/40">
                      PNG · JPG · WEBP
                    </p>
                  </button>
                </div>

                {paymentScreenshot && (
                  <p className="mt-2 text-xs text-lime-700">
                    Selected: {paymentScreenshot.name}
                  </p>
                )}
              </div>

              <p className="text-xs leading-6 text-black/50">
                Your payment will be verified manually by our team.
                Uploading a screenshot does not confirm successful payment.
              </p>

              {paymentError && (
                <p className="text-sm font-bold text-red-600">
                  {paymentError}
                </p>
              )}

              <button
                type="submit"
                disabled={paymentSubmitting || !hasPaymentMethod}
                className="w-full bg-[#c8ff00] py-4 text-xs font-black tracking-[0.2em] transition hover:bg-[#171815] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {paymentSubmitting
                  ? "SUBMITTING ORDER..."
                  : !hasPaymentMethod
                    ? "PAYMENT UNAVAILABLE"
                    : "SUBMIT PAYMENT DETAILS ↗"}
              </button>

            </form>
          </div>
        </div>
      )}

      {/* Order Success Screen */}
      {orderSuccessOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg bg-[#eeeee8] p-7 text-center md:p-10">

            <div className="mx-auto flex h-16 w-16 items-center justify-center bg-[#c8ff00] text-3xl font-black">
              ✓
            </div>

            <p className="mt-7 text-[10px] font-black tracking-[0.3em] text-[#737951]">
              URBAN AURA — ORDER CONFIRMATION
            </p>

            <h2 className="mt-4 text-4xl font-black tracking-tight">
              ORDER PLACED<span className="text-[#c8ff00]">.</span>
            </h2>

            <p className="mt-4 text-sm leading-7 text-black/60">
              Thank you for shopping with Urban Aura.
              Your order has been successfully submitted.
            </p>

            <div className="mt-8 border border-black/15 bg-[#e3e3da] p-5">
              <p className="text-[10px] font-black tracking-widest text-[#737951]">
                YOUR ORDER ID
              </p>

              <p className="mt-3 break-all text-sm font-bold">
                {successOrderId}
              </p>

              <p className="mt-5 border-t border-black/10 pt-4 text-xs font-bold">
                PAYMENT STATUS: PENDING VERIFICATION
              </p>
            </div>

            <p className="mt-6 text-xs leading-6 text-black/50">
              Our team will manually verify your payment.
              You can track your order using your registered mobile number.
            </p>

            <button
              onClick={() => {
                window.location.href = "/track";
              }}
              className="mt-7 w-full bg-[#c8ff00] py-4 text-xs font-black tracking-widest transition hover:bg-[#171815] hover:text-white"
            >
              TRACK MY ORDERS →
            </button>

            <button
              onClick={() => setOrderSuccessOpen(false)}
              className="mt-4 w-full border border-[#171815] py-4 text-xs font-black tracking-widest transition hover:bg-[#171815] hover:text-white"
            >
              CONTINUE SHOPPING
            </button>

          </div>
        </div>
      )}

      {/* Cart Drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="h-full w-full max-w-md overflow-y-auto bg-[#eeeee8] p-6 text-[#171815] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >

            <div className="flex items-center justify-between border-b border-black/15 pb-5">
              <h2 className="text-2xl font-black tracking-tight">
                YOUR BAG ({cartCount})
              </h2>

              <button
                onClick={() => setCartOpen(false)}
                className="text-3xl"
                aria-label="Close cart"
              >
                ×
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="py-20 text-center">
                <p className="text-lg font-black">YOUR BAG IS EMPTY.</p>

                <button
                  onClick={() => setCartOpen(false)}
                  className="mt-6 bg-[#c8ff00] px-6 py-3 text-xs font-black tracking-widest"
                >
                  CONTINUE SHOPPING
                </button>
              </div>
            ) : (
              <>
                <div className="divide-y divide-black/10">
                  {cart.map((item) => {
                    const productQuantity = cart
                      .filter((cartItem) => cartItem.id === item.id)
                      .reduce((sum, cartItem) => sum + cartItem.quantity, 0);

                    return (
                      <div
                        key={`${item.id}-${item.size}-${item.color}`}
                        className="flex gap-4 py-5"
                      >
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-28 w-24 object-cover"
                        />

                        <div className="flex-1">
                          <p className="text-sm font-black">{item.name}</p>

                          <p className="mt-2 text-xs text-black/50">
                            Size: {item.size} | Colour: {item.color}
                          </p>

                          <p className="mt-2 text-sm font-bold">
                            ₹{(item.price * item.quantity).toLocaleString("en-IN")}
                          </p>

                          <div className="mt-3 flex items-center gap-3">
                            <button
                              onClick={() =>
                                updateQuantity(item.id, item.size, item.color, -1)
                              }
                              className="h-7 w-7 border border-black/20"
                            >
                              −
                            </button>

                            <span className="text-xs font-bold">
                              {item.quantity}
                            </span>

                            <button
                              onClick={() =>
                                updateQuantity(item.id, item.size, item.color, 1)
                              }
                              disabled={productQuantity >= item.stock}
                              className="h-7 w-7 border border-black/20 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              +
                            </button>
                          </div>

                          <button
                            onClick={() =>
                              removeItem(item.id, item.size, item.color)
                            }
                            className="mt-3 text-[9px] font-bold tracking-widest text-red-600"
                          >
                            REMOVE
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-8 border-t border-black/20 pt-6">
                  <div className="flex justify-between text-lg font-black">
                    <span>SUBTOTAL</span>
                    <span>₹{total.toLocaleString("en-IN")}</span>
                  </div>

                  <p className="mt-3 text-xs text-black/50">
                    Shipping and payment details will be added during checkout.
                  </p>

                  <button
                    onClick={() => {
                      setCartOpen(false);
                      setCheckoutOpen(true);
                    }}
                    className="mt-7 w-full bg-[#c8ff00] py-4 text-xs font-black tracking-widest hover:bg-black hover:text-white"
                  >
                    PROCEED TO CHECKOUT ↗
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

    </main>
  );
}
