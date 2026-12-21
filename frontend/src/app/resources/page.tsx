import { pageMetadata } from '@/lib/site-meta';
import { lines, pairItems } from '@/lib/site-text';
import { pageText } from '@/lib/site-text-server';
import { JoinClose, PageBanner } from '@/components/site/PublicPage';

export const metadata = pageMetadata('/resources');
// The wording comes from the website editor on every visit, so a published change shows at once.
export const dynamic = 'force-dynamic';

function Guide({ id, band, title, lead, steps, noteTitle, note }: { id: string; band?: boolean; title: string; lead: string; steps: string; noteTitle: string; note: string }) {
  return (
    <section id={id} className={`hm-section ${band ? 'hm-section--band' : 'hm-section--tight'}`}>
      <div className="hm-container">
        <div className="hm-head hm-head--split">
          <h2>{title}</h2>
          <p className="lead">{lead}</p>
        </div>
        <ol className="hm-steps">
          {pairItems(steps).map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.text}</p></li>)}
        </ol>
        <div className="hm-note">
          <h3>{noteTitle}</h3>
          <ul>{lines(note).map((item) => <li key={item}>{item}</li>)}</ul>
        </div>
      </div>
    </section>
  );
}

// Two study guides on one page (the old /resources/mock-tests and /resources/pyq pages redirect to their sections).
// Wording: lib/site-text.ts.
export default async function ResourcesPage() {
  const text = await pageText('resources');
  return (
    <div data-theme="hum" className="hm">
      <PageBanner title={text.title} lead={text.lead}>
        <p className="hm-banner__jump"><a href="#mock-tests" className="hm-link">Mock tests</a> <a href="#past-papers" className="hm-link">Past papers</a></p>
      </PageBanner>

      <Guide id="mock-tests" title={text.mockTitle} lead={text.mockLead} steps={text.mockSteps} noteTitle={text.mockNoteTitle} note={text.mockNote} />
      <Guide id="past-papers" band title={text.papersTitle} lead={text.papersLead} steps={text.papersSteps} noteTitle={text.papersNoteTitle} note={text.papersNote} />

      <JoinClose />
    </div>
  );
}
