import { CheckCircle2 } from 'lucide-react';
import { pageMetadata } from '@/lib/site-meta';
import { JoinClose, PageBanner } from '@/components/site/PublicPage';

export const metadata = pageMetadata('/exams');

// The exams and the course, on one page (the old /courses page redirects here).
const exams = [
  { name: 'CBSE boards, Class 11 and 12', text: 'Concepts built for the board exam, with past board papers by year and chapter.' },
  { name: 'JEE Main and Advanced', text: 'Concepts taken to the depth JEE asks, with past JEE questions, timed practice and full mock tests.' },
  { name: 'NDA', text: 'Speed, accuracy and steady test habits for the NDA maths paper.' },
  { name: 'CUET', text: 'Revision and mock tests for the quantitative section.' },
];

const included = [
  'Classes with Sindhu, in a topic order she sets',
  'Chapter practice and a notebook of your mistakes',
  'Timed tests and full mock tests, marked at once',
  'A revision plan built from your own attempts',
  'Doubts answered while you study',
  'Progress and fees parents can see',
];

export default function ExamsPage() {
  return (
    <div data-theme="hum" className="hm">
      <PageBanner title="The exams we prepare for" lead="Class 11 and 12 mathematics for four exams. Choose yours when you join, and Sindhu guides the topics, practice and tests for it." />

      <section className="hm-section hm-section--tight">
        <div className="hm-container">
          <ul className="hm-rows">
            {exams.map((exam) => (
              <li key={exam.name} className="hm-row">
                <h2 className="hm-row__title">{exam.name}</h2>
                <p>{exam.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="hm-section hm-section--band">
        <div className="hm-container hm-rowsplit">
          <div className="hm-head">
            <h2>In every batch</h2>
            <p className="lead">Whichever exam you sit, the course works the same way.</p>
          </div>
          <ul className="hm-checks">
            {included.map((item) => <li key={item}><CheckCircle2 aria-hidden />{item}</li>)}
          </ul>
        </div>
      </section>

      <JoinClose />
    </div>
  );
}
