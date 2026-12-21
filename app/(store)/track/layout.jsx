// Metadata for a client-component page (a 'use client' page cannot export it itself).
export const metadata = { title: 'Track your order', description: 'Check the status of your HAWA AMBER order with your order number and mobile number.', alternates: { canonical: '/track' } };

export default function Layout({ children }) {
  return children;
}
