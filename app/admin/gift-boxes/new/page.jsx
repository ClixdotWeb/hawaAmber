import GiftBoxForm from '@/components/admin/GiftBoxForm';
import { PageHead } from '@/components/admin/ui';

export default function NewGiftBoxPage() {
  return (
    <>
      <PageHead title="Add gift box" sub="Bundle products into a gift box with its own price and optional packaging." />
      <GiftBoxForm />
    </>
  );
}
