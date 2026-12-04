'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { getUser } from '@/lib/client';
import { useCart } from './CartProvider';

export function useCurrentUser() {
  const [user, setUser] = useState(null);
  useEffect(() => {
    const load = () => setUser(getUser());
    load();
    window.addEventListener('auth-change', load);
    window.addEventListener('storage', load);
    return () => {
      window.removeEventListener('auth-change', load);
      window.removeEventListener('storage', load);
    };
  }, []);
  return user;
}

const round = (compact) => `relative grid place-items-center rounded-full text-ink transition hover:bg-mint hover:text-gold-deep ${compact ? 'h-10 w-10' : 'h-12 w-12'}`;

export function AccountButton({ compact = false }) {
  const user = useCurrentUser();
  const href = user ? (user.is_staff ? '/admin' : '/dashboard') : '/login';
  const label = user ? (user.is_staff ? 'Admin panel' : 'My account') : 'Log in';
  return (
    <Link prefetch={false} href={href} className={round(compact)} aria-label={label} title={label}>
      <Icon name="user" className={compact ? 'h-[22px] w-[22px]' : 'h-6 w-6'} strokeWidth={1.8} />
    </Link>
  );
}

export function HeaderCart({ compact = false }) {
  const { count, setOpen, popKey } = useCart();
  return (
    <button type="button" onClick={() => setOpen(true)} className={round(compact)} aria-label={`Open cart, ${count} items`}>
      <span data-cart-target="header" className="grid place-items-center">
        <Icon name="bag" className={compact ? 'h-[22px] w-[22px]' : 'h-6 w-6'} strokeWidth={1.8} />
      </span>
      <span key={popKey} className={`${popKey ? 'cart-badge-pop ' : ''}absolute right-0 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-rose px-1 text-[10px] font-bold text-white ring-2 ring-white`}>
        {count}
      </span>
    </button>
  );
}

/** Opens the category drawer (MobileNav listens for this event) */
export function MenuButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event('open-shop-menu'))}
      className="-ml-1.5 grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink transition hover:bg-mint"
      aria-label="Open categories"
    >
      <Icon name="menu" className="h-[22px] w-[22px]" />
    </button>
  );
}
