import GiftBoxForm from '@/components/admin/GiftBoxForm';
import { PageHead } from '@/components/admin/ui';

export default async function EditGiftBoxPage({ params, searchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  return (
    <>
      <PageHead title="Edit gift box" sub={sp.created ? 'Gift box created.' : 'Changes apply to the storefront as soon as you save.'} />
      <GiftBoxForm giftBoxId={id} />
    </>
  );
}
