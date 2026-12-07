import {
  Banknote,
  Car,
  CreditCard,
  HeartPulse,
  Home,
  Landmark,
  Repeat,
  RotateCcw,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Tag,
  Users,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';
import type { PaymentKind } from '../types/finance';

export function CategoryIcon({
  iconKey,
  className = 'w-4 h-4',
}: {
  iconKey: string;
  className?: string;
}) {
  switch (iconKey) {
    case 'shopping-basket':
      return <ShoppingBasket className={className} />;
    case 'utensils':
      return <Utensils className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'zap':
      return <Zap className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'repeat':
      return <Repeat className={className} />;
    case 'heart-pulse':
      return <HeartPulse className={className} />;
    case 'wallet':
      return <Wallet className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'rotate-ccw':
      return <RotateCcw className={className} />;
    default:
      return <Tag className={className} />;
  }
}

export function PaymentKindIcon({
  kind,
  className = 'w-4 h-4',
}: {
  kind: PaymentKind;
  className?: string;
}) {
  switch (kind) {
    case 'upi':
      return <Smartphone className={className} />;
    case 'bank':
      return <Landmark className={className} />;
    case 'card':
      return <CreditCard className={className} />;
    case 'cash':
      return <Banknote className={className} />;
  }
}
