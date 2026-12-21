// Metadata for a client-component page (a 'use client' page cannot export it itself).
export const metadata = { title: 'Wishlist', robots: { index: false, follow: true } };

export default function Layout({ children }) {
  return children;
}
