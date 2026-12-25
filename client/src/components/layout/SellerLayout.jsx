import {
  LayoutDashboard,
  Package,
  ClipboardCheck,
  Recycle,
  BarChart3,
  Settings,
} from 'lucide-react';
import WorkspaceShell from './WorkspaceShell';

const SELLER_NAV = [
  { to: '/seller/dashboard', label: 'Seller Dashboard', icon: LayoutDashboard, end: true },
  { to: '/seller/products', label: 'Products', icon: Package },
  { to: '/seller/returns', label: 'Return Review', icon: ClipboardCheck },
  { to: '/seller/recovery', label: 'Recovery Routes', icon: Recycle },
  { to: '/seller/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/seller/profile', label: 'Profile & Settings', icon: Settings },
];

export default function SellerLayout() {
  return (
    <WorkspaceShell
      roleLabel="Seller"
      badgeVariant="forest"
      navItems={SELLER_NAV}
      switchToPath="/buyer/dashboard"
      switchToLabel="Switch to Buyer Layout"
      accentClass="bg-[#f3efe7] border-border"
    />
  );
}
