import FinderClient from './FinderClient';
import { getVisibleCategories } from '@/lib/catalog';

export const metadata = {
  title: 'Find your fragrance',
  description: 'Answer three quick questions and we will suggest HAWA AMBER fragrances that suit you.',
};

export default async function FinderPage() {
  const families = await getVisibleCategories({ kind: 'family' });
  return <FinderClient families={families.map(({ name, slug, description }) => ({ name, slug, description }))} />;
}
