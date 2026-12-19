import { SuccessExperience } from '@/components/marketing/PublicExperiences';
import { NOT_IN_SEARCH } from '@/lib/site-meta';

// Kept out of search results until the named stories on this page are confirmed as real students' words.
export const metadata = { title: 'Student stories', ...NOT_IN_SEARCH };
export default function SuccessPage() { return <SuccessExperience />; }
