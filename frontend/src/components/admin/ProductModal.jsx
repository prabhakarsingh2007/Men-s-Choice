import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { fetchWithAuth } from '../../js/services/api.js';

export default function ProductModal({ productId, categories, onClose, onSaved, notify }) {
  const isEdit = Boolean(productId);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [comparePrice, setComparePrice] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [materials, setMaterials] = useState('');
  const [care, setCare] = useState('');
  const [defaultSizes, setDefaultSizes] = useState(['30', '32', '34', '36']);
  const [imageFile, setImageFile] = useState(null);

  useEffect(() => {
    if (!isEdit) return;
    let cancelled = false;
    (async () => {
      const res = await fetchWithAuth(`/api/admin/products/${productId}/`);
      if (!res.ok) {
        if (!cancelled) {
          notify('Error loading product details.');
          onClose();
        }
        return;
      }
      const d = await res.json();
      const p = d.product;
      if (!cancelled && p) {
        setName(p.name || '');
        setCategory(String(p.category?.id || p.category || ''));
        setPrice(String(p.price || ''));
        setComparePrice(String(p.original_price || p.compare_at_price || ''));
        setSubtitle(p.subtitle || p.short_description || '');
        setDescription(p.description || '');
        setMaterials(p.fabric || p.materials || '');
        setCare(p.care || p.care_instructions || '');
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isEdit, productId, notify, onClose]);

  const toggleSize = (sz) => {
    setDefaultSizes((prev) =>
      prev.includes(sz) ? prev.filter((x) => x !== sz) : [...prev, sz]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);

    const payload = {
      name: name.trim(),
      category,
      price,
      original_price: comparePrice ? parseFloat(comparePrice) : null,
      compare_at_price: comparePrice ? parseFloat(comparePrice) : null,
      subtitle: subtitle.trim(),
      short_description: subtitle.trim(),
      description: description.trim(),
      fabric: materials.trim(),
      materials: materials.trim(),
      care: care.trim(),
      care_instructions: care.trim(),
    };

    if (!isEdit && defaultSizes.length > 0) {
      payload.variants = defaultSizes.map((sz) => ({
        size: sz,
        color_name: 'Standard',
        stock_quantity: 50,
        low_stock_threshold: 10,
      }));
    }

    try {
      const url = isEdit ? `/api/admin/products/${productId}/` : '/api/admin/products/';
      const method = isEdit ? 'PATCH' : 'POST';
      const res = await fetchWithAuth(url, { method, body: JSON.stringify(payload) });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(
          data.message || (data.errors ? JSON.stringify(data.errors) : 'Failed to save product.')
        );
      }

      const savedId = isEdit ? productId : data.product.id;
      if (imageFile) {
        const formData = new FormData();
        formData.append('image', imageFile);
        formData.append('is_primary', 'true');
        await fetchWithAuth(`/api/admin/products/${savedId}/images/`, {
          method: 'POST',
          body: formData,
        });
      }

      notify(isEdit ? 'Product updated successfully.' : 'Product created successfully.');
      onSaved();
    } catch (err) {
      setErrorMsg(err.message);
      setSaving(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[2100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="max-h-[90vh] w-full max-w-[680px] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 max-sm:px-4">
          <h3 className="text-lg font-bold text-slate-900">
            {isEdit ? 'Edit Product' : 'Create New Product'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading product...</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-6 max-sm:p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Product Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Italian Indigo Selvedge Denim"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Category *</label>
                <select
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900"
                >
                  <option value="">Select category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Selling Price (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="2499.00"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Compare At Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={comparePrice}
                  onChange={(e) => setComparePrice(e.target.value)}
                  placeholder="3499.00"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Short Description / Subtitle</label>
              <input
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Handcrafted premium tailored cotton"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Full Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed product specifications, fit guide, and heritage..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Fabric / Materials</label>
                <input
                  type="text"
                  value={materials}
                  onChange={(e) => setMaterials(e.target.value)}
                  placeholder="100% Ring-Spun Cotton"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Care Instructions</label>
                <input
                  type="text"
                  value={care}
                  onChange={(e) => setCare(e.target.value)}
                  placeholder="Cold wash inside out"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
                />
              </div>
            </div>

            {!isEdit && (
              <div className="border-t border-slate-200 pt-3">
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Default Sizes to Initialize (Stock: 50 each)
                </label>
                <div className="flex flex-wrap gap-3 text-sm">
                  {['30', '32', '34', '36', '38'].map((sz) => (
                    <label key={sz} className="inline-flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={defaultSizes.includes(sz)}
                        onChange={() => toggleSize(sz)}
                        className="accent-slate-900"
                      />
                      <span>{sz}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-slate-200 pt-3">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isEdit ? 'Upload New Image' : 'Primary Product Image'}
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <span className="mt-1 block text-xs text-slate-500">JPG, PNG, or WEBP up to 5MB</span>
            </div>

            {errorMsg && <div className="text-xs font-medium text-red-600">{errorMsg}</div>}

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="cursor-pointer rounded-lg bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {saving ? 'Saving...' : isEdit ? 'Update Product' : 'Create Product'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
