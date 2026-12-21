// Loads Razorpay Checkout on demand and opens it for a server-created order.
import { api } from './api-client';

let loading;
function loadScript() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.Razorpay) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { loading = null; reject(new Error('Could not load the payment window. Check your connection and try again.')); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

/** Resolves with the verified order, rejects with { dismissed: true } if the customer closes the window. */
export async function payWithRazorpay(payment) {
  await loadScript();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: payment.keyId,
      order_id: payment.razorpayOrderId,
      amount: payment.amount,
      currency: payment.currency,
      name: payment.name,
      description: payment.description,
      prefill: payment.prefill,
      theme: { color: '#1c1a17' },
      handler: async (resp) => {
        try {
          resolve(await api('/api/payment/razorpay/verify', { method: 'POST', body: resp }));
        } catch (err) {
          reject(err);
        }
      },
      modal: { ondismiss: () => reject(Object.assign(new Error('Payment was not completed.'), { dismissed: true })) },
    });
    rzp.on('payment.failed', () => { /* Razorpay shows the error and lets the customer retry in the same window */ });
    rzp.open();
  });
}
