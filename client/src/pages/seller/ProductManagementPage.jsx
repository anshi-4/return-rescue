import { useCallback, useEffect, useState } from 'react';
import { PackagePlus, Archive, RotateCcw, Pencil, X } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import StatusStamp from '../../components/second-life/StatusStamp';
import { EmptyState, ErrorState, LoadingState } from '../../components/second-life/FeedbackStates';
import {
  archiveProductRequest,
  createProductRequest,
  listProductsRequest,
  updateProductRequest,
} from '../../services/productService';
import { extractApiError } from '../../services/apiClient';
import { formatInrFromPaise } from '../../utils/formatters';

const CATEGORIES = [
  'APPAREL',
  'FOOTWEAR',
  'ELECTRONICS',
  'HOME_KITCHEN',
  'ACCESSORIES',
  'OTHER',
];

const EMPTY_FORM = {
  name: '',
  description: '',
  category: 'APPAREL',
  priceRupees: '',
  inventory: '10',
  windowDays: '7',
  imageUrl: '',
};

export default function ProductManagementPage() {
  const [products, setProducts] = useState([]);
  const [includeArchived, setIncludeArchived] = useState(true);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const data = await listProductsRequest({
        mine: 'true',
        includeArchived: includeArchived ? 'true' : 'false',
        limit: 50,
      });
      setProducts(data.items || []);
    } catch (err) {
      setErrorMessage(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [includeArchived]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (product) => {
    setEditingId(product._id);
    setForm({
      name: product.name,
      description: product.description,
      category: product.category,
      priceRupees: String((product.pricePaise / 100).toFixed(2)),
      inventory: String(product.inventory),
      windowDays: String(product.returnPolicy?.windowDays || 7),
      imageUrl: product.imageUrl || '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const priceNum = Number(form.priceRupees);
    const invNum = Number.parseInt(form.inventory, 10);
    const windowNum = Number.parseInt(form.windowDays, 10);

    if (!Number.isFinite(priceNum) || priceNum < 0) {
      setFormError('Enter a valid non-negative price in INR (₹).');
      return;
    }
    if (!Number.isInteger(invNum) || invNum < 0) {
      setFormError('Inventory must be a whole number (0 or more).');
      return;
    }
    if (!Number.isInteger(windowNum) || windowNum < 7) {
      setFormError('Return window cannot be shorter than 7 days.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      category: form.category,
      // Convert INR rupees -> integer paise on submit
      pricePaise: Math.round(priceNum * 100),
      inventory: invNum,
      imageUrl: form.imageUrl.trim(),
      returnPolicy: {
        windowDays: windowNum,
        allowsExchange: true,
        allowsTroubleshooting: true,
      },
    };

    setSaving(true);
    try {
      if (editingId) {
        await updateProductRequest(editingId, payload);
      } else {
        await createProductRequest(payload);
      }
      setFormOpen(false);
      await loadProducts();
    } catch (err) {
      setFormError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (product) => {
    setErrorMessage('');
    try {
      await archiveProductRequest(product._id, !product.isActive);
      await loadProducts();
    } catch (err) {
      setErrorMessage(extractApiError(err));
    }
  };

  return (
    <div>
      <PageHeader
        badgeLabel="Screen 8 · Seller Catalog"
        title="Product Management"
        description="Add, edit, and archive your products. Prices are stored in MongoDB as integer paise (INR)."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-sm border-2 border-forest bg-forest px-4 py-2 text-sm font-semibold text-surface transition hover:bg-forest-hover"
          >
            <PackagePlus className="h-4 w-4" />
            Add Product
          </button>
        }
      />

      {errorMessage ? (
        <div className="mb-5">
          <ErrorState
            code="PRODUCT_ERROR"
            title="Could not load products"
            message={errorMessage}
            onRetry={loadProducts}
          />
        </div>
      ) : null}

      {/* Create / Edit Form Drawer */}
      {formOpen ? (
        <section className="tag-card mb-6 rounded-lg border-2 border-ink bg-surface p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-ink">
              {editingId ? 'Edit Product' : 'New Product'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close form"
              className="rounded-sm border border-border p-1.5 text-ink-secondary hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError ? (
            <div className="mb-4">
              <ErrorState code="VALIDATION_ERROR" title="Check form fields" message={formError} />
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                Product Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Organic Cotton Kurta"
                className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                Description
              </label>
              <textarea
                rows={2}
                required
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Short product description, material, included accessories..."
                className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                Price (₹ INR — saved as integer paise)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.priceRupees}
                onChange={(e) => setForm((f) => ({ ...f, priceRupees: e.target.value }))}
                placeholder="1499.00"
                className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 font-mono text-sm focus:border-forest focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                  Inventory
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={form.inventory}
                  onChange={(e) => setForm((f) => ({ ...f, inventory: e.target.value }))}
                  className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 font-mono text-sm focus:border-forest focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                  Window (days)
                </label>
                <input
                  type="number"
                  min="7"
                  required
                  value={form.windowDays}
                  onChange={(e) => setForm((f) => ({ ...f, windowDays: e.target.value }))}
                  className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 font-mono text-sm focus:border-forest focus:outline-none"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                Image URL (Optional https://)
              </label>
              <input
                type="url"
                value={form.imageUrl}
                onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                placeholder="https://example.com/product.jpg"
                className="w-full rounded-sm border-2 border-border bg-canvas px-3 py-2 text-sm focus:border-forest focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-sm border-2 border-forest bg-forest px-5 py-2 text-sm font-semibold text-surface hover:bg-forest-hover disabled:opacity-60"
              >
                {saving ? 'Saving…' : editingId ? 'Save Changes' : 'Create Product'}
              </button>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-sm border border-border bg-canvas px-4 py-2 text-sm font-medium text-ink hover:bg-muted"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {/* Filter Row */}
      <div className="mb-4 flex items-center justify-between gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-secondary">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="h-4 w-4 accent-forest"
          />
          Show archived products
        </label>
        <span className="font-mono text-[11px] text-ink-muted">{products.length} item(s)</span>
      </div>

      {loading ? (
        <LoadingState title="Loading catalog…" description="Reading your products from MongoDB." />
      ) : products.length === 0 ? (
        <EmptyState
          code="CATALOG-00"
          title="No products yet"
          description="Create your first product so buyers can place demo orders and test the return workflow."
          actionLabel="Add Product"
          onAction={openCreate}
        />
      ) : (
        <div className="tag-card overflow-x-auto rounded-lg border-2 border-ink bg-surface">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-border bg-paper-deep font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {products.map((product) => (
                <tr key={product._id} className={!product.isActive ? 'bg-paper-deep/50' : ''}>
                  <td className="px-4 py-3.5">
                    <p className="font-semibold text-ink">{product.name}</p>
                    <p className="font-mono text-[10px] text-ink-muted">
                      {product._id.slice(-8).toUpperCase()} · Window: {product.returnPolicy?.windowDays || 7}d
                    </p>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-ink-secondary">
                    {product.category}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-sm font-semibold text-ink">
                    {formatInrFromPaise(product.pricePaise)}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-ink">{product.inventory}</td>
                  <td className="px-4 py-3.5">
                    <StatusStamp
                      status={product.isActive ? 'APPROVED' : 'CANCELLED'}
                      subtext={product.isActive ? 'LIVE' : 'ARCHIVED'}
                      size="sm"
                    />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(product)}
                        className="inline-flex items-center gap-1 rounded-sm border border-border bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleArchive(product)}
                        className="inline-flex items-center gap-1 rounded-sm border border-border bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-muted"
                      >
                        {product.isActive ? (
                          <>
                            <Archive className="h-3.5 w-3.5" />
                            Archive
                          </>
                        ) : (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" />
                            Restore
                          </>
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
