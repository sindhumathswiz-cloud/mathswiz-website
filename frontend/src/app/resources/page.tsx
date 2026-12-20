import { pageMetadata } from '@/lib/site-meta';
import { JoinClose, PageBanner } from '@/components/site/PublicPage';

export const metadata = pageMetadata('/resources');

// Two study guides on one page (the old /resources/mock-tests and /resources/pyq pages redirect to their sections).
export default function ResourcesPage() {
  return (
    <div data-theme="hum" className="hm">
      <PageBanner title="Study guides" lead="How to get the most from a mock test and a past paper, whichever exam you are sitting.">
        <p className="hm-banner__jump"><a href="#mock-tests" className="hm-link">Mock tests</a> <a href="#past-papers" className="hm-link">Past papers</a></p>
      </PageBanner>

      <section id="mock-tests" className="hm-section hm-section--tight">
        <div className="hm-container">
          <div className="hm-head hm-head--split">
            <h2>Make the timer familiar before it matters</h2>
            <p className="lead">A safe place to practise pacing and calm decisions, then plan your revision from the report.</p>
          </div>
          <ol className="hm-steps">
            <li><h3>Choose</h3><p>Start with a chapter check, or prepare for a full paper.</p></li>
            <li><h3>Attempt</h3><p>Work in one sitting, with a clear timer and no distractions.</p></li>
            <li><h3>Analyse</h3><p>Use the report to plan the questions and concepts to revisit.</p></li>
          </ol>
          <div className="hm-note">
            <h3>After every test</h3>
            <ul>
              <li>Review every incorrect and flagged question.</li>
              <li>See the time you spent on each topic.</li>
              <li>Add your weak topics to your next practice plan.</li>
            </ul>
          </div>
        </div>
      </section>

      <section id="past-papers" className="hm-section hm-section--band">
        <div className="hm-container">
          <div className="hm-head hm-head--split">
            <h2>Use past papers to practise decisions</h2>
            <p className="lead">A past paper helps most when treated like a real attempt: timed, reviewed, then turned into a revision plan.</p>
          </div>
          <ol className="hm-steps">
            <li><h3>Mark what slowed you</h3><p>Flag the questions that took too long, even the ones you got right.</p></li>
            <li><h3>Name the mistake</h3><p>Separate a concept gap from a careless error. They need different fixes.</p></li>
            <li><h3>Retry after revision</h3><p>Come back to the right questions once the concept is fresh again.</p></li>
          </ol>
          <div className="hm-note">
            <h3>What to bring to each paper</h3>
            <ul>
              <li>A timer: practise one uninterrupted sitting when you can.</li>
              <li>A review note: write why an answer went wrong, not just the answer.</li>
            </ul>
          </div>
        </div>
      </section>

      <JoinClose />
    </div>
  );
}
