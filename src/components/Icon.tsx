/**
 * Centralized Icon component using lucide-react-native (SVG-based, no font files needed).
 *
 * Usage:
 *   <Icon name="home" size={20} color="#000" />
 *
 * Supports dynamic icon names via a lookup map.
 * Only icons actually used in the app are included to keep bundle size small.
 */
import React from 'react';
import {
  Home,
  ShoppingCart,
  CreditCard,
  Package,
  Menu,
  ShoppingBag,
  Truck,
  DollarSign,
  BarChart2,
  Folder,
  List,
  Users,
  User,
  LogOut,
  Pencil,
  Trash2,
  Plus,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Info,
  Anchor,
  Search,
  X,
  ChevronDown,
  ChevronRight,
  Calendar,
  Map,
  Wallet,
  ChevronUp,
  RefreshCw,
  SlidersHorizontal,
  TrendingUp,
  TrendingDown,
  ArrowDownLeft,
  ArrowUpRight,
  Database,
  Layers,
  Banknote,
  FileText,
  Gift,
  Percent,
  type LucideProps,
} from 'lucide-react-native';

/**
 * Map of kebab-case icon names → Lucide components.
 * Add new icons here as needed.
 */
const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  home: Home,
  'shopping-cart': ShoppingCart,
  'credit-card': CreditCard,
  package: Package,
  menu: Menu,
  'shopping-bag': ShoppingBag,
  truck: Truck,
  'dollar-sign': DollarSign,
  'bar-chart-2': BarChart2,
  folder: Folder,
  list: List,
  users: Users,
  user: User,
  'log-out': LogOut,
  'edit-2': Pencil,
  'trash-2': Trash2,
  plus: Plus,
  'alert-circle': AlertCircle,
  'alert-triangle': AlertTriangle,
  'check-circle': CheckCircle,
  'x-circle': XCircle,
  info: Info,
  anchor: Anchor,
  search: Search,
  x: X,
  'chevron-down': ChevronDown,
  'chevron-right': ChevronRight,
  calendar: Calendar,
  map: Map,
  wallet: Wallet,
  'chevron-up': ChevronUp,
  'refresh-cw': RefreshCw,
  'sliders-horizontal': SlidersHorizontal,
  'trending-up': TrendingUp,
  'trending-down': TrendingDown,
  'arrow-down-left': ArrowDownLeft,
  'arrow-up-right': ArrowUpRight,
  database: Database,
  layers: Layers,
  banknote: Banknote,
  'file-text': FileText,
  gift: Gift,
  percent: Percent,
};

export interface IconProps {
  /** kebab-case icon name (e.g. 'home', 'alert-circle', 'trash-2') */
  name: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export default function Icon({
  name,
  size = 24,
  color = '#000',
  strokeWidth = 2,
}: IconProps) {
  const LucideIcon = ICON_MAP[name];

  if (!LucideIcon) {
    if (__DEV__) {
      console.warn(`[Icon] Unknown icon name: "${name}". Add it to ICON_MAP.`);
    }
    return null;
  }

  return <LucideIcon size={size} color={color} strokeWidth={strokeWidth} />;
}
