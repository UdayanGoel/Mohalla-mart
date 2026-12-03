import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  PackageCheck,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, makeId, OperationType } from '../lib/firebase';
import {
  makeCatalogueSlug,
  sanitizeKeywords,
  syncMasterCatalogue,
} from '../lib/seedCatalogue';
import { MASTER_CATALOGUE_SEED } from '../data/masterCatalogue';
import {
  FIELD_LIMITS,
  MARKET_CATEGORIES,
  type CatalogueItem,
} from '../types/marketplace';

interface AdminCatalogueModalProps {
  open: boolean;
  onClose: () => void;
  adminUid: string;
  adminEmail: string;
  catalogueItems: CatalogueItem[];
}

export const AdminCatalogueModal: React.FC<AdminCatalogueModalProps> = ({
  open,
  onClose,
  adminUid,
  adminEmail,
  catalogueItems,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogueItem | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>(MARKET_CATEGORIES[0]);
  const [subcategory, setSubcategory] = useState('Fresh Vegetables');
  const [brand, setBrand] = useState('');
  const [unit, setUnit] = useState('500 g');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [previewFailed, setPreviewFailed] = useState(false);

  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeCount = useMemo(
    () => catalogueItems.filter((c) => c.isActive !== false).length,
    [catalogueItems]
  );

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return catalogueItems.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (statusFilter === 'active' && item.isActive === false) return false;
      if (statusFilter === 'inactive' && item.isActive !== false) return false;
      if (!q) return true;
      const hay = `${item.name} ${item.brand || ''} ${item.category} ${item.subcategory} ${item.slug} ${(item.keywords || []).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [catalogueItems, searchTerm, categoryFilter, statusFilter]);

  if (!open) return null;

  const openCreateForm = () => {
    setEditingItem(null);
    setName('');
    setCategory(MARKET_CATEGORIES[0]);
    setSubcategory('Fresh Vegetables');
    setBrand('');
    setUnit('500 g');
    setDescription('');
    setImageUrl('');
    setKeywordsText('');
    setIsActive(true);
    setPreviewFailed(false);
    setErrorMessage(null);
    setFormOpen(true);
  };

  const openEditForm = (item: CatalogueItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategory(item.category);
    setSubcategory(item.subcategory || 'General');
    setBrand(item.brand || '');
    setUnit(item.unit);
    setDescription(item.description || '');
    setImageUrl(item.imageUrl || '');
    setKeywordsText(Array.isArray(item.keywords) ? item.keywords.join(', ') : '');
    setIsActive(item.isActive !== false);
    setPreviewFailed(false);
    setErrorMessage(null);
    setFormOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    const cleanName = name.trim().slice(0, FIELD_LIMITS.PRODUCT_NAME_MAX);
    const cleanCat = category.trim().slice(0, FIELD_LIMITS.CATEGORY_MAX);
    const cleanSub = subcategory.trim().slice(0, FIELD_LIMITS.SUBCATEGORY_MAX);
    const cleanBrand = brand.trim().slice(0, FIELD_LIMITS.PRODUCT_BRAND_MAX);
    const cleanUnit = unit.trim().slice(0, FIELD_LIMITS.UNIT_MAX);
    const cleanDesc = description.trim().slice(0, FIELD_LIMITS.PRODUCT_DESC_MAX);
    const cleanImageUrl = imageUrl.trim().slice(0, 2000);
    const cleanKeywords = sanitizeKeywords(keywordsText);

    if (cleanName.length < 2) {
      setErrorMessage('Product name must be at least 2 characters.');
      return;
    }
    if (cleanSub.length < 2) {
      setErrorMessage('Subcategory must be at least 2 characters.');
      return;
    }
    if (!cleanUnit) {
      setErrorMessage('Unit (e.g. 500 g, 1 L) is required.');
      return;
    }
    if (!/^https:\/\/.+|^\/src\/assets\/.+/i.test(cleanImageUrl)) {
      setErrorMessage('Provide a valid verified HTTPS product image URL (no Firebase Storage needed).');
      return;
    }

    const slug = makeCatalogueSlug(cleanName, cleanBrand, cleanUnit);
    const duplicate = catalogueItems.find(
      (c) =>
        c.id !== editingItem?.id &&
        (c.slug.toLowerCase() === slug.toLowerCase() ||
          (c.name.trim().toLowerCase() === cleanName.toLowerCase() &&
            (c.brand || '').trim().toLowerCase() === cleanBrand.toLowerCase() &&
            c.unit.trim().toLowerCase() === cleanUnit.toLowerCase()))
    );

    if (duplicate) {
      setErrorMessage(
        `Duplicate product detected in master catalogue ("${duplicate.name}", ${duplicate.unit}). Edit the existing product instead.`
      );
      return;
    }

    setSaving(true);
    try {
      const targetId = editingItem?.id || makeId('cat');
      const payload = {
        id: targetId,
        slug,
        name: cleanName,
        category: cleanCat,
        subcategory: cleanSub,
        ...(cleanBrand ? { brand: cleanBrand } : {}),
        unit: cleanUnit,
        description: cleanDesc || `${cleanBrand ? `${cleanBrand} ` : ''}${cleanName} (${cleanUnit}).`,
        imageUrl: cleanImageUrl,
        ...(cleanKeywords.length > 0 ? { keywords: cleanKeywords } : {}),
        isActive,
        createdBy: editingItem?.createdBy || adminUid,
        updatedAt: serverTimestamp(),
      };

      if (editingItem) {
        await updateDoc(doc(db, 'catalogue', targetId), payload).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, `catalogue/${targetId}`)
        );
        setStatusMessage(`Updated "${cleanName}" in the central master catalogue.`);
      } else {
        await setDoc(doc(db, 'catalogue', targetId), {
          ...payload,
          createdAt: serverTimestamp(),
        }).catch((err) =>
          handleFirestoreError(err, OperationType.CREATE, `catalogue/${targetId}`)
        );
        setStatusMessage(`Published "${cleanName}" to the central master catalogue.`);
      }
      setFormOpen(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save master catalogue item.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: CatalogueItem) => {
    setTogglingId(item.id);
    setErrorMessage(null);
    try {
      await updateDoc(doc(db, 'catalogue', item.id), {
        isActive: item.isActive === false,
        updatedAt: serverTimestamp(),
      }).catch((err) =>
        handleFirestoreError(err, OperationType.UPDATE, `catalogue/${item.id}`)
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to update product status.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (item: CatalogueItem) => {
    if (deletingId === item.id) {
      setErrorMessage(null);
      try {
        await deleteDoc(doc(db, 'catalogue', item.id)).catch((err) =>
          handleFirestoreError(err, OperationType.DELETE, `catalogue/${item.id}`)
        );
        setStatusMessage(`Deleted "${item.name}" from master catalogue.`);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to delete item.');
      } finally {
        setDeletingId(null);
      }
    } else {
      setDeletingId(item.id);
    }
  };

  const handleSyncDefaults = async () => {
    setSyncing(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await syncMasterCatalogue(adminUid);
      setStatusMessage(
        res.addedCount > 0
          ? `Added ${res.addedCount} verified catalogue items (${res.skippedCount} already existed). Total: ${res.totalCatalogueCount}.`
          : `All ${res.skippedCount} verified default catalogue items are already in Firestore.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to sync default catalogue.');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white border border-[var(--border)] rounded-t-3xl sm:rounded-2xl w-full max-w-6xl shadow-2xl overflow-hidden flex flex-col max-h-[94dvh] pb-safe">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3 bg-[#F7F9F8]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-emerald-100 text-[var(--primary)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[var(--forest)] truncate">
                Central Master Catalogue Manager
              </h2>
              <p className="text-xs text-[var(--muted-foreground)] truncate">
                Admin: {adminEmail} · {activeCount} active / {catalogueItems.length} total master products
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSyncDefaults()}
              className="min-h-[40px] px-3 rounded-lg border border-[var(--border)] bg-white hover:bg-[var(--muted)] text-xs font-semibold text-[var(--forest)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {syncing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--primary)]" />
              ) : (
                <Database className="w-3.5 h-3.5 text-[var(--primary)]" />
              )}
              <span>Sync Verified Catalogue ({MASTER_CATALOGUE_SEED.length})</span>
            </button>

            <button
              type="button"
              onClick={openCreateForm}
              className="min-h-[40px] px-3.5 rounded-lg bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Master Product</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close catalogue admin"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--muted-foreground)] hover:text-[var(--forest)] hover:bg-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status / Error Alerts */}
        {(statusMessage || errorMessage) && (
          <div className="px-4 sm:px-6 pt-3 space-y-2 shrink-0">
            {statusMessage && (
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--primary)] shrink-0" />
                  <span>{statusMessage}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setStatusMessage(null)}
                  className="text-emerald-700 hover:underline font-semibold cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
            {errorMessage && (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
                <span>{errorMessage}</span>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="text-red-800 hover:underline font-semibold cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}

        {/* Create / Edit Form Panel */}
        {formOpen && (
          <form
            onSubmit={(e) => void handleSaveItem(e)}
            className="m-4 sm:mx-6 sm:my-4 p-4 sm:p-5 rounded-2xl border border-[var(--primary)]/30 bg-[#F7F9F8] space-y-4 overflow-y-auto max-h-[55vh] shrink-0"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--forest)]">
                {editingItem ? `Edit Master Product · ${editingItem.name}` : 'Add New Master Catalogue Product'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="text-xs font-semibold text-[var(--muted-foreground)] hover:text-[var(--forest)] cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--forest)] mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Amul Pasteurised Butter"
                  className="w-full px-3 h-10 text-sm bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--forest)] mb-1">
                  Brand
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Amul, Tata Sampann, Fresh Farm"
                  className="w-full px-3 h-10 text-sm bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--forest)] mb-1">
                  Pack Size / Unit *
                </label>
                <input
                  type="text"
                  required
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="e.g. 500 g, 1 L, 6 pcs"
                  className="w-full px-3 h-10 text-sm bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--forest)] mb-1">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 h-10 text-sm bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--primary)]"
                >
                  {MARKET_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--forest)] mb-1">
                  Subcategory *
                </label>
                <input
                  type="text"
                  required
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  placeholder="e.g. Butter & Cream, Atta & Flours"
                  className="w-full px-3 h-10 text-sm bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--forest)] mb-1">
                  Search Keywords (comma-separated)
                </label>
                <input
                  type="text"
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  placeholder="e.g. butter, makhan, salted butter"
                  className="w-full px-3 h-10 text-sm bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-start">
              <div className="lg:col-span-2 space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--forest)] mb-1">
                    Verified Product Image URL * (HTTPS image URL — no Firebase Storage)
                  </label>
                  <input
                    type="url"
                    required
                    value={imageUrl}
                    onChange={(e) => {
                      setImageUrl(e.target.value);
                      setPreviewFailed(false);
                    }}
                    placeholder="https://images.openfoodfacts.org/... or https://upload.wikimedia.org/..."
                    className="w-full px-3 h-10 text-sm bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--forest)] mb-1">
                    Product Description
                  </label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Concise accurate product details shown across vendor comparison cards..."
                    className="w-full p-2.5 text-sm bg-white border border-[var(--border)] rounded-lg focus:outline-none focus:border-[var(--primary)]"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--forest)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="w-4 h-4 accent-[var(--primary)]"
                  />
                  <span>Publish active in Master Catalogue (vendors can select & sell this item)</span>
                </label>
              </div>

              {/* Live Image Preview */}
              <div className="p-3 rounded-xl bg-white border border-[var(--border)] flex items-center gap-3">
                <div className="w-16 h-16 rounded-lg bg-[var(--muted)] border border-[var(--border)] flex items-center justify-center overflow-hidden shrink-0">
                  {imageUrl.trim() && !previewFailed ? (
                    <img
                      src={imageUrl.trim()}
                      alt={name || 'Product preview'}
                      referrerPolicy="no-referrer"
                      onError={() => setPreviewFailed(true)}
                      className="w-full h-full object-contain p-1"
                    />
                  ) : (
                    <PackageCheck className="w-6 h-6 text-[var(--muted-foreground)]" />
                  )}
                </div>
                <div className="text-[11px] text-[var(--muted-foreground)] leading-snug">
                  <div className="font-semibold text-[var(--forest)]">Live Image Preview</div>
                  {!imageUrl.trim()
                    ? 'Paste a direct product photo URL to preview.'
                    : previewFailed
                      ? 'Could not load image from this URL.'
                      : 'Image loads cleanly.'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 h-10 rounded-lg border border-[var(--border)] bg-white text-xs font-semibold text-[var(--forest)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 h-10 rounded-lg bg-[var(--primary)] hover:bg-[var(--forest)] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{editingItem ? 'Save Changes' : 'Create Catalogue Product'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Search & Filter Toolbar */}
        <div className="px-4 sm:px-6 py-3 border-b border-[var(--border)] flex flex-wrap items-center gap-2.5 bg-white shrink-0">
          <div className="flex-1 min-w-[200px] flex items-center gap-2 px-3 h-10 rounded-lg bg-[var(--muted)] border border-[var(--border)]">
            <Search className="w-4 h-4 text-[var(--muted-foreground)] shrink-0" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search master catalogue by name, brand, slug, keyword..."
              className="w-full bg-transparent text-xs sm:text-sm outline-none"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 px-3 rounded-lg border border-[var(--border)] bg-white text-xs font-medium text-[var(--forest)]"
          >
            <option value="All">All Categories ({catalogueItems.length})</option>
            {MARKET_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')
            }
            className="h-10 px-3 rounded-lg border border-[var(--border)] bg-white text-xs font-medium text-[var(--forest)]"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Deactivated Only</option>
          </select>
        </div>

        {/* Catalogue Items List */}
        <div className="flex-1 overflow-y-auto p-4 sm:px-6 space-y-2.5 bg-[#F8FAF9]">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center bg-white border border-[var(--border)] rounded-2xl space-y-3">
              <p className="text-sm font-semibold text-[var(--forest)]">
                No master catalogue products match this filter.
              </p>
              <p className="text-xs text-[var(--muted-foreground)]">
                Click &ldquo;Sync Verified Catalogue ({MASTER_CATALOGUE_SEED.length})&rdquo; above to populate all curated products, or add a custom item.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl border bg-white flex items-center gap-3 ${
                    item.isActive === false
                      ? 'border-amber-200 opacity-75'
                      : 'border-[var(--border)]'
                  }`}
                >
                  <div className="w-14 h-14 rounded-lg bg-[#F7F9F8] border border-[var(--border)] flex items-center justify-center overflow-hidden shrink-0">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain p-1"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs sm:text-sm font-bold text-[var(--forest)] truncate">
                        {item.name}
                      </h4>
                      {item.isActive === false && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold shrink-0">
                          Inactive
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                      {item.brand ? `${item.brand} · ` : ''}
                      {item.unit} · {item.category} / {item.subcategory}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                      {item.slug}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={togglingId === item.id}
                      onClick={() => void handleToggleActive(item)}
                      title={item.isActive === false ? 'Publish product' : 'Deactivate product'}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--forest)] hover:bg-[var(--muted)] cursor-pointer disabled:opacity-50"
                    >
                      {item.isActive === false ? (
                        <EyeOff className="w-4 h-4 text-amber-600" />
                      ) : (
                        <Eye className="w-4 h-4 text-[var(--primary)]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      title="Edit product"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--forest)] hover:bg-[var(--muted)] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      title={deletingId === item.id ? 'Click again to confirm delete' : 'Delete product'}
                      className={`min-w-[36px] min-h-[36px] px-2 flex items-center justify-center rounded-lg border cursor-pointer text-[11px] font-semibold ${
                        deletingId === item.id
                          ? 'bg-red-600 text-white border-red-600'
                          : 'border-[var(--border)] text-red-600 hover:bg-red-50'
                      }`}
                    >
                      {deletingId === item.id ? 'Confirm?' : <Trash2 className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
