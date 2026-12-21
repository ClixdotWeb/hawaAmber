'use client';

import { useEffect } from 'react';
import { useCart } from '@/context/CartContext';

/** Hands the store's order rules (set from the admin) to the cart, so notes on product cards use the same number as the server. */
export default function RulesSync({ min20ml = 0, shipping }) {
  const { setSet20, setShipFlat } = useCart();
  useEffect(() => { setSet20(Number(min20ml) || 0); }, [min20ml, setSet20]);
  useEffect(() => { if (shipping > 0) setShipFlat(shipping); }, [shipping, setShipFlat]);
  return null;
}
