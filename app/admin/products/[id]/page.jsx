import ProductForm from '@/components/admin/ProductForm';
import { PageHead } from '@/components/admin/ui';

export default async function EditProductPage({ params, searchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  return (
    <>
      <PageHead title="Edit product" sub={sp.created ? 'Product created. Add images or adjust stock below.' : 'Changes apply to the storefront as soon as you save.'} />
      <ProductForm productId={id} />
    </>
  );
}
