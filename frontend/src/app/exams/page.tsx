import { pageMetadata } from '@/lib/site-meta';
import { pairItems } from '@/lib/site-text';
import { pageText } from '@/lib/site-text-server';
import { JoinClose, PageBanner } from '@/components/site/PublicPage';

export const metadata = pageMetadata('/exams');
// The wording comes from the website editor on every visit, so a published change shows at once.
export const dynamic = 'force-dynamic';

// What the two classes cover (the old /courses page redirects here). How the course works is on the home page. Wording: lib/site-text.ts.
export default async function ExamsPage() {
  const text = await pageText('exams');
  return (
    <div data-theme="hum" className="hm">
      <PageBanner title={text.title} lead={text.lead} />

      <section className="hm-section hm-section--tight">
        <div className="hm-container">
          <ul className="hm-rows">
            {pairItems(text.exams).map((exam) => (
              <li key={exam.title} className="hm-row">
                <h2 className="hm-row__title">{exam.title}</h2>
                <p>{exam.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <JoinClose />
    </div>
  );
}
