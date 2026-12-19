import { TestExperience } from '@/components/marketing/PublicExperiences';
import { pageMetadata } from '@/lib/site-meta';

export const metadata = pageMetadata('/test');
export default function TestPage() { return <TestExperience />; }
