import ImageSearch from '@/components/store/ImageSearch';
import { Breadcrumb } from '@/components/store/Bits';

export const metadata = {
  title: 'Search by photo',
  description: 'Take or upload a photo of a product and find it in our shop.',
};

export default function ImageSearchPage() {
  return (
    <div className="container-x py-4 md:py-6">
      <Breadcrumb items={[{ name: 'Home', href: '/' }, { name: 'Search by photo' }]} />
      <div className="mt-4 md:mt-6">
        <ImageSearch />
      </div>
    </div>
  );
}
