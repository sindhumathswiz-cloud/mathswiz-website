import { MockTestsExperience } from '@/components/marketing/PublicExperiences';
import { pageMetadata } from '@/lib/site-meta';

export const metadata = pageMetadata('/resources/mock-tests');
export default function MockTestsPage() { return <MockTestsExperience />; }
