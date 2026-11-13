import CheckoutClient from './CheckoutClient';
import { getSetting, onlinePaymentsConfigured } from '@/lib/settings';

export const metadata = { title: 'Checkout', robots: { index: false } };

export default async function CheckoutPage() {
  const payments = await getSetting('payments');
  const methods = {
    cod: payments.codEnabled,
    online: payments.onlineEnabled && onlinePaymentsConfigured(),
  };
  return <CheckoutClient methods={methods} />;
}
