import ProductForm from '@/components/admin/ProductForm';
import { PageHead } from '@/components/admin/ui';

export default function NewProductPage() {
  return (
    <>
      <PageHead title="Add product" sub="Create a product with its sizes, prices, stock and images." />
      <ProductForm />
    </>
  );
}
