
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Collection = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  is_visible: boolean;
  display_order: number;
};

export default function CollectionsPage() {
  const router = useRouter();

  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    let active = true;

    const loadCollections = async () => {
      const { data: { user }, error: userError } =
        await supabase.auth.getUser();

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

      const { data, error: fetchError } = await supabase
        .from("collections")
        .select("*")
        .order("display_order", { ascending: true });

      if (!active) return;

      if (fetchError) {
        setError(fetchError.message);
      } else {
        setCollections(data || []);
      }

      setLoading(false);
    };

    loadCollections();

    return () => {
      active = false;
    };
  }, [router]);

  const createSlug = (value: string) => {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDescription("");
  };

  const handleEdit = (collection: Collection) => {
    setEditingId(collection.id);
    setName(collection.name);
    setDescription(collection.description || "");
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const slug = createSlug(name);

      if (!slug) {
        throw new Error("Please enter a valid collection name.");
      }

      if (editingId) {
        const { error: updateError } = await supabase
          .from("collections")
          .update({
            name: name.trim(),
            slug,
            description: description.trim(),
          })
          .eq("id", editingId);

        if (updateError) throw updateError;

        setSuccess("Collection updated successfully.");
      } else {
        const { error: insertError } = await supabase
          .from("collections")
          .insert({
            name: name.trim(),
            slug,
            description: description.trim(),
            is_visible: true,
            display_order: collections.length + 1,
          });

        if (insertError) throw insertError;

        setSuccess("Collection created successfully.");
      }

      resetForm();

      const { data, error: refreshError } = await supabase
        .from("collections")
        .select("*")
        .order("display_order", { ascending: true });

      if (refreshError) throw refreshError;

      setCollections(data || []);
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  const handleVisibility = async (collection: Collection) => {
    setError("");
    setSuccess("");

    const { error: updateError } = await supabase
      .from("collections")
      .update({ is_visible: !collection.is_visible })
      .eq("id", collection.id);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setCollections((previous) =>
      previous.map((item) =>
        item.id === collection.id
          ? { ...item, is_visible: !item.is_visible }
          : item
      )
    );

    setSuccess(
      collection.is_visible
        ? "Collection hidden successfully."
        : "Collection published successfully."
    );
  };

  const handleDelete = async (collection: Collection) => {
    const confirmed = window.confirm(
      `Delete "${collection.name}" collection?`
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    const { error: deleteError } = await supabase
      .from("collections")
      .delete()
      .eq("id", collection.id);

    if (deleteError) {
      setError(deleteError.message);
      return;
    }

    setCollections((previous) =>
      previous.filter((item) => item.id !== collection.id)
    );

    if (editingId === collection.id) resetForm();

    setSuccess("Collection deleted successfully.");
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#eeeee8]">
        <p className="text-xs font-black tracking-[0.25em] text-[#171815]">
          LOADING COLLECTIONS...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#eeeee8] text-[#171815]">
      <header className="border-b border-[#d4d4cb]">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-5 md:px-10">
          <div>
            <h1 className="text-2xl font-black tracking-[-0.08em]">
              URBAN<span className="text-[#c8ff00]">.</span>AURA
            </h1>
            <p className="mt-1 text-[9px] font-bold tracking-[0.3em]">
              COLLECTION MANAGEMENT
            </p>
          </div>

          <button
            onClick={() => router.push("/admin/dashboard")}
            className="bg-[#171815] px-5 py-3 text-[10px] font-black tracking-widest text-[#c8ff00] hover:bg-[#c8ff00] hover:text-[#171815]"
          >
            DASHBOARD ↗
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-5 py-10 md:px-10 md:py-14">
        <div className="mb-10">
          <p className="mb-3 text-[10px] font-black tracking-[0.3em]">
            <span className="text-[#c8ff00]">●</span> STORE MANAGEMENT / 002
          </p>

          <h2 className="text-4xl font-black tracking-[-0.07em] md:text-6xl">
            COLLECTIONS<span className="text-[#c8ff00]">.</span>
          </h2>

          <p className="mt-4 text-sm text-[#66665e]">
            Create and organize your store collections.
          </p>
        </div>

        {error && (
          <div className="mb-6 border border-red-300 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-6 border border-[#b8d900] bg-[#c8ff00]/20 p-4 text-sm font-semibold">
            {success}
          </div>
        )}

        <section className="mb-14 bg-[#e3e3da] p-6 md:p-9">
          <div className="mb-7">
            <p className="text-[10px] font-black tracking-[0.25em]">
              COLLECTION DETAILS
            </p>

            <h3 className="mt-2 text-2xl font-black">
              {editingId ? "EDIT COLLECTION" : "CREATE COLLECTION"}
              <span className="text-[#c8ff00]">.</span>
            </h3>
          </div>

          <form onSubmit={handleSave} className="space-y-5">
            <div>
              <label className="mb-2 block text-xs font-bold">
                COLLECTION NAME *
              </label>

              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="New Arrivals"
                className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-sm text-[#171815] outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00]"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-bold">
                DESCRIPTION
              </label>

              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Write collection description..."
                className="w-full border border-[#bdbdb3] bg-[#eeeee8] px-4 py-3 text-sm text-[#171815] outline-none focus:border-[#171815] focus:ring-2 focus:ring-[#c8ff00]"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={saving}
                className="bg-[#171815] px-8 py-4 text-xs font-black tracking-[0.2em] text-[#c8ff00] hover:bg-[#c8ff00] hover:text-[#171815] disabled:opacity-50"
              >
                {saving
                  ? "SAVING..."
                  : editingId
                    ? "UPDATE COLLECTION"
                    : "CREATE COLLECTION"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="border border-[#171815] px-6 py-4 text-xs font-bold hover:bg-[#171815] hover:text-white"
                >
                  CANCEL
                </button>
              )}
            </div>
          </form>
        </section>

        <section>
          <div className="mb-7">
            <p className="mb-2 text-[10px] font-black tracking-[0.25em]">
              STORE ORGANIZATION / 003
            </p>

            <h3 className="text-3xl font-black">
              ALL COLLECTIONS<span className="text-[#c8ff00]">.</span>
            </h3>
          </div>

          {collections.length === 0 ? (
            <div className="border border-[#d4d4cb] bg-[#e3e3da] p-10 text-center">
              No collections found.
            </div>
          ) : (
            <div className="space-y-4">
              {collections.map((collection) => (
                <div
                  key={collection.id}
                  className="flex flex-col gap-5 border border-[#d4d4cb] bg-[#e3e3da] p-6 md:flex-row md:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <h4 className="text-xl font-black">
                        {collection.name}
                      </h4>

                      <span
                        className={`px-2 py-1 text-[8px] font-black tracking-widest ${
                          collection.is_visible
                            ? "bg-[#c8ff00] text-[#171815]"
                            : "bg-[#171815] text-white"
                        }`}
                      >
                        {collection.is_visible ? "PUBLISHED" : "HIDDEN"}
                      </span>
                    </div>

                    <p className="mt-2 text-xs text-[#66665e]">
                      {collection.description || "No description"}
                    </p>

                    <p className="mt-2 text-[10px] font-bold text-[#66665e]">
                      SLUG: {collection.slug}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleEdit(collection)}
                      className="border border-[#171815] px-4 py-3 text-[10px] font-black hover:bg-[#171815] hover:text-white"
                    >
                      EDIT
                    </button>

                    <button
                      onClick={() => handleVisibility(collection)}
                      className="bg-[#171815] px-4 py-3 text-[10px] font-black text-[#c8ff00] hover:bg-[#c8ff00] hover:text-[#171815]"
                    >
                      {collection.is_visible ? "HIDE" : "PUBLISH"}
                    </button>

                    <button
                      onClick={() => handleDelete(collection)}
                      className="border border-red-300 px-4 py-3 text-[10px] font-black text-red-700 hover:bg-red-600 hover:text-white"
                    >
                      DELETE
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer className="mt-16 border-t border-[#d4d4cb] pt-6">
          <div className="flex flex-wrap justify-between gap-3 text-[9px] font-bold tracking-[0.15em] text-[#66665e]">
            <p>URBAN AURA CLOTHING © 2026</p>
            <p>COLLECTION MANAGEMENT</p>
          </div>
        </footer>
      </div>
    </main>
  );
}
