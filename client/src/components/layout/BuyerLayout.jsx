import {
  LayoutDashboard,
  ShoppingBag,
  RotateCcw,
  Lightbulb,
  Clock,
  Settings,
} from 'lucide-react';
import WorkspaceShell from './WorkspaceShell';

const BUYER_NAV = [
  { to: '/buyer/dashboard', label: 'Buyer Dashboard', icon: LayoutDashboard, end: true },
  { to: '/buyer/orders', label: 'My Orders', icon: ShoppingBag },
  { to: '/buyer/returns/new', label: 'Request Return', icon: RotateCcw },
  { to: '/buyer/suggested-fix', label: 'Suggested Fix', icon: Lightbulb },
  { to: '/buyer/returns', label: 'Return Status', icon: Clock, end: true },
  { to: '/buyer/profile', label: 'Profile & Settings', icon: Settings },
];

export default function BuyerLayout() {
  return (
    <WorkspaceShell
      roleLabel="Buyer"
      badgeVariant="sage"
      navItems={BUYER_NAV}
      switchToPath="/seller/dashboard"
      switchToLabel="Switch to Seller Layout"
      accentClass="bg-surface border-border"
    />
  );
}
