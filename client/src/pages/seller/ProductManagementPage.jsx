import { PackagePlus } from 'lucide-react';
import PageHeader from '../../components/common/PageHeader';
import PhaseBanner from '../../components/common/PhaseBanner';
import Badge from '../../components/common/Badge';
import { formatInrFromPaise } from '../../utils/formatters';

const PLACEHOLDER_PRODUCTS = [
  {
    sku: 'RR-KURTA-01',
    name: 'Organic Cotton Kurta',
    category: 'APPAREL',
    pricePaise: 149900,
    stock: 'Variant stock preview (S / M / L)',
  },
  {
    sku: 'RR-LAMP-02',
    name: 'Rechargeable Desk Lamp',
    category: 'ELECTRONICS',
    pricePaise: 249900,
    stock: 'Standard stock preview',
  },
];

export default function ProductManagementPage() {
  return (
    <div>
      <PageHeader
        badgeLabel="Screen 8 · Seller Placeholder"
        title="Product Management"
        description="Add, edit, and archive your products. Prices are stored in MongoDB as integer paise (INR)."
        action={
          <button
            type="button"
            disabled
            className="inline-flex items-center gap-2 rounded-xl bg-forest px-4 py-2.5 text-sm font-medium text-surface opacity-60 cursor-not-allowed"
          >
            <PackagePlus className="h-4 w-4" />
            Add Product (Phase 3)
          </button>
        }
      />

      <PhaseBanner />

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="border-b border-border bg-muted/60 text-xs text-ink-secondary">
            <tr>
              <th className="px-4 py-3 font-medium">Product</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Price (INR)</th>
              <th className="px-4 py-3 font-medium">Inventory</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {PLACEHOLDER_PRODUCTS.map((item) => (
              <tr key={item.sku}>
                <td className="px-4 py-3.5">
                  <p className="font-medium text-ink">{item.name}</p>
                  <p className="text-xs text-ink-muted">{item.sku}</p>
                </td>
                <td className="px-4 py-3.5 text-xs text-ink-secondary">{item.category}</td>
                <td className="px-4 py-3.5 font-medium text-ink">
                  {formatInrFromPaise(item.pricePaise)}
                </td>
                <td className="px-4 py-3.5 text-xs text-ink-secondary">{item.stock}</td>
                <td className="px-4 py-3.5">
                  <Badge variant="ochre">Placeholder</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
