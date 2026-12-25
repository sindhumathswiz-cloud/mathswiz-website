import { CheckCircle2 } from 'lucide-react';
import { pageMetadata } from '@/lib/site-meta';
import { lines, pairItems } from '@/lib/site-text';
import { pageText } from '@/lib/site-text-server';
import { JoinClose, PageBanner } from '@/components/site/PublicPage';

export const metadata = pageMetadata('/exams');
// The wording comes from the website editor on every visit, so a published change shows at once.
export const dynamic = 'force-dynamic';

// The exams and the course, on one page (the old /courses page redirects here). Wording: lib/site-text.ts.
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

      <section className="hm-section hm-section--tight">
        <div className="hm-container">
          <div className="hm-head hm-head--split">
            <h2>{text.howTitle}</h2>
            <p className="lead">{text.howLead}</p>
          </div>
          <ol className="hm-steps hm-steps--4">
            {pairItems(text.howSteps).map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>)}
          </ol>
        </div>
      </section>

      <section className="hm-section hm-section--band">
        <div className="hm-container">
          <div className="hm-head hm-head--split">
            <h2>{text.includedTitle}</h2>
            <p className="lead">{text.includedLead}</p>
          </div>
          <ul className="hm-who">
            {[[text.studentsTitle, text.included], [text.parentsTitle, text.parents]].map(([title, items]) => (
              <li key={title}>
                <h3>{title}</h3>
                <ul className="hm-checks">
                  {lines(items).map((item) => <li key={item}><CheckCircle2 aria-hidden />{item}</li>)}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <JoinClose />
    </div>
  );
}
