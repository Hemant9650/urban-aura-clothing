
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Product = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  images: string[];
  sizes: string[];
  colors: any;
  stock: number;
  collection_id: string | null;
  category: string | null;
  tag: string | null;
  is_visible: boolean;
  display_order: number;
};

type Collection = {
  id: string;
  name: string;
};

export default function ProductsPage() {
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);

  // Multiple image states
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [tag, setTag] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [description, setDescription] = useState("");
  const [sizes, setSizes] = useState("S, M, L, XL, XXL");
  const [colors, setColors] = useState("Black, Olive, Cream");
  const [collectionId, setCollectionId] = useState("");

  // Create and clean up image previews
  useEffect(() => {
    const previews = imageFiles.map((file) =>
      URL.createObjectURL(file)
    );

    setImagePreviews(previews);

    return () => {
      previews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [imageFiles]);

  useEffect(() => {
    let active = true;

    const loadData = async () => {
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

      const [productsResult, collectionsResult] = await Promise.all([
        supabase
          .from("products")
          .select("*")
          .order("display_order", { ascending: true }),

        supabase
          .from("collections")
          .select("id, name")
          .order("display_order", { ascending: true }),
      ]);

      if (!active) return;

      if (productsResult.error || collectionsResult.error) {
        setError("Unable to load products. Please refresh the page.");
      } else {
        setProducts((productsResult.data || []) as Product[]);
        setCollections(collectionsResult.data || []);
      }

      setPageLoading(false);
    };

    loadData();

    return () => {
      active = false;
    };
  }, [router]);

  const resetForm = () => {
    setEditingId(null);
    setImageFiles([]);
    setExistingImages([]);
    setName("");
    setCategory("");
    setTag("");
    setPrice("");
    setStock("0");
    setDescription("");
    setSizes("S, M, L, XL, XXL");
    setColors("Black, Olive, Cream");
    setCollectionId("");

    const fileInput = document.getElementById(
      "product-images"
    ) as HTMLInputElement | null;

    if (fileInput) fileInput.value = "";
  };

  const createSlug = (value: string) => {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  };

  const handleEdit = (product: Product) => {
    setEditingId(product.id);
    setName(product.name);
    setCategory(product.category || "");
    setTag(product.tag || "");
    setPrice(String(product.price));
    setStock(String(product.stock));
    setDescription(product.description || "");
    setSizes((product.sizes || []).join(", "));

    const productColors = Array.isArray(product.colors)
      ? product.colors.map((color: any) =>
          typeof color === "string" ? color : color.name
        )
      : [];

    setColors(productColors.join(", "));
    setCollectionId(product.collection_id || "");

    setExistingImages(product.images || []);
    setImageFiles([]);

    setError("");
    setSuccess("");

    const fileInput = document.getElementById(
      "product-images"
    ) as HTMLInputElement | null;

    if (fileInput) fileInput.value = "";

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleImageSelect = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const selectedFiles = Array.from(e.target.files || []);

    if (selectedFiles.length === 0) return;

    setImageFiles((previous) => [...previous, ...selectedFiles]);

    e.target.value = "";
  };

  const removeExistingImage = (index: number) => {
    setExistingImages((previous) =>
      previous.filter((_, i) => i !== index)
    );
  };

  const removeNewImage = (index: number) => {
    setImageFiles((previous) =>
      previous.filter((_, i) => i !== index)
    );
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const slug = createSlug(name);

      if (!slug) {
        throw new Error("Please enter a valid product name.");
      }

      // Keep existing images and upload new images
      const uploadedImages: string[] = [];

      for (const imageFile of imageFiles) {
        const fileExtension =
          imageFile.name.split(".").pop()?.toLowerCase() || "jpg";

        const filePath = `${Date.now()}-${crypto.randomUUID()}.${fileExtension}`;

        const { error: uploadError } = await supabase.storage
          .from("product-images")
          .upload(filePath, imageFile);

        if (uploadError) {
          throw new Error(
            "Image upload failed: " + uploadError.message
          );
        }

        const { data: imageData } = supabase.storage
          .from("product-images")
          .getPublicUrl(filePath);

        uploadedImages.push(imageData.publicUrl);
      }

      const finalImages = [
        ...existingImages,
        ...uploadedImages,
      ];

      const productData = {
        name: name.trim(),
        slug,
        category: category.trim(),
        tag: tag.trim(),
        price: Number(price),
        stock: Number(stock),
        description: description.trim(),
        sizes: sizes
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        colors: colors
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        images: finalImages,
        collection_id: collectionId || null,
      };

      if (editingId) {
        const { error: updateError } = await supabase
          .from("products")
          .update(productData)
          .eq("id", editingId);

        if (updateError) throw updateError;

        setSuccess("Product updated successfully.");
      } else {
        const { error: insertError } = await supabase
          .from("products")
          .insert({
            ...productData,
            is_visible: true,
            display_order: products.length + 1,
          });

        if (insertError) throw insertError;

        setSuccess("Product added successfully.");
      }

      resetForm();

      const { data, error: refreshError } = await supabase
        .from("products")
        .select("*")
        .order("display_order", { ascending: true });

      if (refreshError) throw refreshError;

      setProducts((data || []) as Product[]);
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  const handleVisibility = async (product: Product) => {
    setError("");
    setSuccess("");

    const { error: updateError } = await supabase
      .from("products")
      .update({ is_visible: !product.is_visible })
      .eq("id", product.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setProducts((previous) =>
      previous.map((item) =>
        item.id === product.id
          ? { ...item, is_visible: !item.is_visible }
          : item
      )
    );

    setSuccess(
      product.is_visible
        ? "Product hidden from website."
        : "Product published on website."
    );
  };

  const handleDelete = async (product: Product) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    const { error: deleteError } = await supabase
      .from("products")
      .delete()
      .eq("id", product.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setProducts((previous) =>
      previous.filter((item) => item.id !== product.id)
    );

    if (editingId === product.id) resetForm();

    setSuccess("Product deleted successfully.");
  };

  if (pageLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#eeeee8]">
        <p className="text-xs font-black tracking-[0.25em] text-[#171815]">
          LOADING PRODUCTS...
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
              PRODUCT MANAGEMENT
            </p>
          </div>

          <button
            onClick={() => router.push("/admin/dashboard")}
            className="bg-[#171815] px-5 py-3 text-[10px] font-black tracking-widest text-[#c8ff00] transition hover:bg-[#c8ff00] hover:text-[#171815]"
          >
            DASHBOARD ↗
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-5 py-10 md:px-10 md:py-14">

        {/* Page title */}
        <div className="mb-10">
          <p className="mb-3 text-[10px] font-black tracking-[0.3em]">
            <span className="text-[#c8ff00]">●</span> STORE MANAGEMENT / 001
          </p>

          <h2 className="text-4xl font-black tracking-[-0.07em] md:text-6xl">
            PRODUCTS<span className="text-[#c8ff00]">.</span>
          </h2>

          <p className="mt-4 text-sm text-[#66665e]">
            Add, update and manage your store products.
          </p>
        </div>

        {error && (
          <div className="mb-6 border border-red-300 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-6 border border-[#b8d900] bg-[#c8ff00]/20 p-4 text-sm font-semibold text-[#171815]">
            {success}
          </div>
        )}

        {/* Add / Edit form */}
        <section className="mb-14 bg-[#e3e3da] p-6 md:p-9">
          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-black tracking-[0.25em]">
                PRODUCT DETAILS
              </p>

              <h3 className="mt-2 text-2xl font-black">
                {editingId ? "EDIT PRODUCT" : "ADD NEW PRODUCT"}
                <span className="text-[#c8ff00]">.</span>
              </h3>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="border border-[#171815] px-4 py-2 text-xs font-bold hover:bg-[#171815] hover:text-white"
              >
                CANCEL EDIT
              </button>
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-5">

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-bold">
                  PRODUCT NAME *
                </label>

                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Oversized Essential Tee"
                  className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-sm text-[#171815] outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00]"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold">
                  CATEGORY
                </label>

                <input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="EVERYDAY / 001"
                  className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-sm text-[#171815] outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00]"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold">
                  PRICE (₹) *
                </label>

                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                  placeholder="1299"
                  className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-sm text-[#171815] outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00]"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold">
                  STOCK *
                </label>

                <input
                  type="number"
                  min="0"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  required
                  placeholder="10"
                  className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-sm text-[#171815] outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00]"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold">
                  PRODUCT TAG
                </label>

                <input
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  placeholder="BEST SELLER"
                  className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-sm text-[#171815] outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00]"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold">
                  COLLECTION
                </label>

                <select
                  value={collectionId}
                  onChange={(e) => setCollectionId(e.target.value)}
                  className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-sm text-[#171815] outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00]"
                >
                  <option value="">No collection</option>

                  {collections.map((collection) => (
                    <option key={collection.id} value={collection.id}>
                      {collection.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold">
                  SIZES
                </label>

                <input
                  value={sizes}
                  onChange={(e) => setSizes(e.target.value)}
                  placeholder="S, M, L, XL, XXL"
                  className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-sm text-[#171815] outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00]"
                />

                <p className="mt-1 text-[10px] text-[#66665e]">
                  Separate sizes with commas.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold">
                  COLORS
                </label>

                <input
                  value={colors}
                  onChange={(e) => setColors(e.target.value)}
                  placeholder="Black, Olive, Cream"
                  className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-sm text-[#171815] outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00]"
                />

                <p className="mt-1 text-[10px] text-[#66665e]">
                  Separate colors with commas.
                </p>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-bold">
                DESCRIPTION
              </label>

              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Write product description..."
                className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-sm text-[#171815] outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00]"
              />
            </div>

            {/* Multiple product images */}
            <div>
              <label className="mb-2 block text-xs font-bold">
                PRODUCT IMAGES
              </label>

              <input
                id="product-images"
                type="file"
                accept="image/*"
                multiple
                onChange={handleImageSelect}
                className="w-full border border-[#bdbdb3] bg-[#eeeee8] p-3 text-sm text-[#171815] file:mr-4 file:border-0 file:bg-[#171815] file:px-4 file:py-2 file:text-xs file:font-bold file:text-[#c8ff00]"
              />

              <p className="mt-2 text-[10px] text-[#66665e]">
                Select multiple images together. You can also add more images later while editing.
              </p>

              {/* Existing images */}
              {existingImages.length > 0 && (
                <div className="mt-6">
                  <p className="mb-3 text-[10px] font-black tracking-widest">
                    EXISTING IMAGES ({existingImages.length})
                  </p>

                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {existingImages.map((image, index) => (
                      <div
                        key={`${image}-${index}`}
                        className="relative overflow-hidden border border-[#bdbdb3] bg-[#d4d4cb]"
                      >
                        <img
                          src={image}
                          alt={`Existing product image ${index + 1}`}
                          className="h-36 w-full object-cover"
                        />

                        <span className="absolute bottom-0 left-0 bg-[#171815]/80 px-2 py-1 text-[9px] font-bold text-white">
                          EXISTING
                        </span>

                        <button
                          type="button"
                          onClick={() => removeExistingImage(index)}
                          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center bg-red-600 text-sm font-black text-white hover:bg-red-700"
                          aria-label="Remove existing image"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* New image previews */}
              {imagePreviews.length > 0 && (
                <div className="mt-6">
                  <p className="mb-3 text-[10px] font-black tracking-widest">
                    NEW IMAGES ({imagePreviews.length})
                  </p>

                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {imagePreviews.map((preview, index) => (
                      <div
                        key={`${preview}-${index}`}
                        className="relative overflow-hidden border border-[#bdbdb3] bg-[#d4d4cb]"
                      >
                        <img
                          src={preview}
                          alt={`New product image ${index + 1}`}
                          className="h-36 w-full object-cover"
                        />

                        <span className="absolute bottom-0 left-0 bg-[#171815]/80 px-2 py-1 text-[9px] font-bold text-white">
                          NEW
                        </span>

                        <button
                          type="button"
                          onClick={() => removeNewImage(index)}
                          className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center bg-red-600 text-sm font-black text-white hover:bg-red-700"
                          aria-label="Remove new image"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {existingImages.length === 0 &&
                imagePreviews.length === 0 && (
                  <div className="mt-4 border border-dashed border-[#bdbdb3] p-6 text-center">
                    <p className="text-xs font-bold text-[#66665e]">
                      NO PRODUCT IMAGES SELECTED
                    </p>
                  </div>
                )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full bg-[#171815] px-8 py-4 text-xs font-black tracking-[0.2em] text-[#c8ff00] transition hover:bg-[#c8ff00] hover:text-[#171815] disabled:opacity-50 md:w-auto"
            >
              {saving
                ? "SAVING PRODUCT..."
                : editingId
                  ? "UPDATE PRODUCT"
                  : "ADD PRODUCT"}
            </button>
          </form>
        </section>

        {/* Product list */}
        <section>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-[10px] font-black tracking-[0.25em]">
                INVENTORY / 002
              </p>

              <h3 className="text-3xl font-black">
                ALL PRODUCTS<span className="text-[#c8ff00]">.</span>
              </h3>
            </div>

            <p className="text-xs font-bold text-[#66665e]">
              {products.length} PRODUCTS
            </p>
          </div>

          {products.length === 0 ? (
            <div className="border border-[#d4d4cb] bg-[#e3e3da] p-10 text-center">
              <p className="font-bold">No products found.</p>
              <p className="mt-2 text-sm text-[#66665e]">
                Add your first product using the form above.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {products.map((product) => (
                <div
                  key={product.id}
                  className="flex flex-col gap-5 border border-[#d4d4cb] bg-[#e3e3da] p-5 md:flex-row md:items-center"
                >
                  <div className="h-28 w-full shrink-0 overflow-hidden bg-[#d4d4cb] md:w-28">
                    {product.images?.[0] ? (
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[10px] font-bold text-[#66665e]">
                        NO IMAGE
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-lg font-black">
                        {product.name}
                      </h4>

                      <span
                        className={`px-2 py-1 text-[8px] font-black tracking-widest ${
                          product.is_visible
                            ? "bg-[#c8ff00] text-[#171815]"
                            : "bg-[#171815] text-white"
                        }`}
                      >
                        {product.is_visible ? "PUBLISHED" : "HIDDEN"}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-[#66665e]">
                      {product.category || "NO CATEGORY"}
                      {product.tag ? ` / ${product.tag}` : ""}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-4 text-xs font-bold">
                      <span>
                        ₹{Number(product.price).toLocaleString("en-IN")}
                      </span>

                      <span>Stock: {product.stock}</span>

                      <span>
                        Sizes: {(product.sizes || []).join(", ") || "—"}
                      </span>

                      <span>
                        Images: {(product.images || []).length}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleEdit(product)}
                      className="border border-[#171815] px-4 py-3 text-[10px] font-black tracking-wider hover:bg-[#171815] hover:text-white"
                    >
                      EDIT
                    </button>

                    <button
                      onClick={() => handleVisibility(product)}
                      className="bg-[#171815] px-4 py-3 text-[10px] font-black tracking-wider text-[#c8ff00] hover:bg-[#c8ff00] hover:text-[#171815]"
                    >
                      {product.is_visible ? "HIDE" : "PUBLISH"}
                    </button>

                    <button
                      onClick={() => handleDelete(product)}
                      className="border border-red-300 px-4 py-3 text-[10px] font-black tracking-wider text-red-700 hover:bg-red-600 hover:text-white"
                    >
                      DELETE
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="mt-16 border-t border-[#d4d4cb] pt-6">
          <div className="flex flex-wrap justify-between gap-3 text-[9px] font-bold tracking-[0.15em] text-[#66665e]">
            <p>URBAN AURA CLOTHING © 2026</p>
            <p>PRODUCT MANAGEMENT</p>
          </div>
        </footer>
      </div>
    </main>
  );
}
