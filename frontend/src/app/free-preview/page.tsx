'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { BarChart3, BookOpenCheck, BrainCircuit, ClipboardCheck, CreditCard, Loader2, LockKeyhole } from 'lucide-react';
import MathRenderer from '@/components/MathRenderer';

type Question = { id: string; content: string; options: string[]; difficulty: string; topic: string; isInteractive: boolean; explanation: string | null };
type Chapter = { classLevel: 'Class 11' | 'Class 12'; chapterName: string; questions: Question[] };
type Result = { isCorrect: boolean; explanation: string };
type Tab = 'dashboard' | 'practice' | 'flashcards' | 'mock';

/** The free preview: the student app's first chapter, on a sheet. Styles: app/public-site.css (.hm-pv). */
export default function FreePreviewPage() {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [classLevel, setClassLevel] = useState<'Class 11' | 'Class 12'>('Class 11');
  const [tab, setTab] = useState<Tab>('dashboard');
  const [cardId, setCardId] = useState<string | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [results, setResults] = useState<Record<string, Result>>({});

  useEffect(() => {
    fetch('/api/free-preview').then(res => res.json()).then(data => setChapters(data.chapters || [])).finally(() => setLoading(false));
  }, []);

  const chapter = chapters.find(item => item.classLevel === classLevel) || chapters[0];
  const questions = chapter?.questions || [];
  const scoreable = questions.filter(question => question.isInteractive);
  const current = scoreable[questionIndex % Math.max(scoreable.length, 1)];
  const score = useMemo(() => Object.values(results).filter(result => result.isCorrect).length, [results]);

  async function answer(question: Question, answerIndex: number) {
    setAnswers(previous => ({ ...previous, [question.id]: answerIndex }));
    const response = await fetch('/api/free-preview/answer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ questionId: question.id, answerIndex }) });
    const data = await response.json();
    if (response.ok) setResults(previous => ({ ...previous, [question.id]: data }));
  }

  function changeClass(nextClass: 'Class 11' | 'Class 12') {
    setClassLevel(nextClass); setQuestionIndex(0); setAnswers({}); setResults({}); setCardId(null); setTab('dashboard');
  }

  if (loading) return <div data-theme="hum" className="hm"><div className="hm-pv__state" role="status"><Loader2 className="hm-spin" aria-label="Loading the free preview" /></div></div>;
  if (!chapter) return (
    <div data-theme="hum" className="hm">
      <div className="hm-container hm-pv__state">
        <div className="grid justify-items-center gap-6">
          <h1>Free preview is being prepared.</h1>
          <Link href="/pricing" className="hm-btn">View plans</Link>
        </div>
      </div>
    </div>
  );

  const nav: Array<[Tab, typeof BarChart3, string]> = [['dashboard', BarChart3, 'Dashboard'], ['practice', BookOpenCheck, 'Practice'], ['flashcards', BrainCircuit, 'Flashcards'], ['mock', ClipboardCheck, 'Chapter mock']];
  return (
    <div data-theme="hum" className="hm">
      <section className="hm-banner">
        <div className="hm-container hm-banner__inner">
          <h1>See the learning flow before you enrol.</h1>
          <p className="lead">Real verified first-chapter content, with premium areas clearly protected.</p>
          <Link href="/pricing" className="hm-btn"><CreditCard aria-hidden />View plans</Link>
        </div>
      </section>

      <section className="hm-section hm-section--tight !pt-0">
        <div className="hm-container">
          <div className="hm-pv">
            <div className="hm-pv__bar">
              <div className="hm-pv__classes" role="group" aria-label="Class">
                {chapters.map(item => (
                  <button key={item.classLevel} type="button" onClick={() => changeClass(item.classLevel)} aria-pressed={item.classLevel === classLevel} className="hm-pv__class">{item.classLevel}</button>
                ))}
              </div>
              <dl className="hm-pv__meta">
                <div><dt>Chapter</dt><dd>{chapter.chapterName}</dd></div>
                <div><dt>Verified questions</dt><dd>{questions.length}</dd></div>
                <div><dt>Scoreable</dt><dd>{scoreable.length}</dd></div>
              </dl>
            </div>

            <div className="hm-pv__body">
              <nav className="hm-pv__side" aria-labelledby="pv-nav">
                <p id="pv-nav" className="hm-pv__label">Preview dashboard</p>
                <ul className="hm-pv__tabs">
                  {nav.map(([value, Icon, label]) => (
                    <li key={value}>
                      <button type="button" onClick={() => setTab(value)} aria-current={tab === value ? 'page' : undefined} className="hm-pv__tab"><Icon aria-hidden />{label}</button>
                    </li>
                  ))}
                </ul>
                <div className="hm-pv__lock">
                  <LockKeyhole aria-hidden />
                  <b>Full dashboard after enrolment.</b>
                  <p>All chapters, saved mistakes and progress trends come with a plan.</p>
                </div>
              </nav>
              <div className="hm-pv__main">
                {tab === 'dashboard' && <Dashboard chapter={chapter} attempted={Object.keys(results).length} score={score} onPractice={() => setTab('practice')} />}
                {tab === 'practice' && <Practice question={current} answer={current ? answers[current.id] : undefined} result={current ? results[current.id] : undefined} onAnswer={answer} onNext={() => setQuestionIndex(index => index + 1)} />}
                {tab === 'flashcards' && <Flashcards questions={questions} flippedId={cardId} onFlip={setCardId} />}
                {tab === 'mock' && <Mock questions={scoreable.slice(0, 5)} answers={answers} results={results} onAnswer={answer} />}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function Dashboard({ chapter, attempted, score, onPractice }: { chapter: Chapter; attempted: number; score: number; onPractice: () => void }) {
  const figures: Array<[string, string]> = [['Free chapter', chapter.chapterName], ['Questions attempted', `${attempted}/${chapter.questions.length}`], ['Preview score', attempted ? `${Math.round((score / attempted) * 100)}%` : '—']];
  return (
    <>
      <dl className="hm-pv__figures">
        {figures.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <div className="hm-pv__task">
        <h2>Explore the free first chapter.</h2>
        <p>This is a restricted version of the student learning experience. Flashcards include every verified question; only questions with a complete answer key appear in scored practice.</p>
        <button type="button" onClick={onPractice} className="hm-btn hm-btn--primary">Open practice</button>
      </div>
    </>
  );
}

function Practice({ question, answer, result, onAnswer, onNext }: { question?: Question; answer?: number; result?: Result; onAnswer: (question: Question, index: number) => void; onNext: () => void }) {
  if (!question) return <p className="hm-pv__note">This chapter has reading and flashcard content, but no answer-keyed questions for scored practice yet.</p>;
  return (
    <div className="grid gap-6">
      <p className="hm-pv__kind">Free chapter practice: {question.topic}</p>
      <div className="hm-pv__question"><MathRenderer content={question.content} /></div>
      <div className="hm-pv__options">
        {question.options.map((option, index) => (
          <div key={option} role="button" tabIndex={0} aria-pressed={answer === index} aria-disabled={!!result} data-correct={answer === index && result?.isCorrect ? 'true' : undefined} onClick={() => !result && onAnswer(question, index)} onKeyDown={event => { if (!result && (event.key === 'Enter' || event.key === ' ')) onAnswer(question, index); }} className="hm-pv__option">
            <span className="hm-pv__letter">{String.fromCharCode(65 + index)}.</span><MathRenderer content={option} />
          </div>
        ))}
      </div>
      {result && (
        <div className={`hm-pv__result${result.isCorrect ? '' : ' hm-pv__result--miss'}`} role="status">
          <p className="font-bold">{result.isCorrect ? 'Correct—well done.' : 'Review the solution, then try the next question.'}</p>
          <div className="text-[0.9375rem] leading-relaxed"><MathRenderer content={result.explanation} /></div>
          <button type="button" onClick={onNext} className="hm-textbtn">Next free question</button>
        </div>
      )}
    </div>
  );
}

function Flashcards({ questions, flippedId, onFlip }: { questions: Question[]; flippedId: string | null; onFlip: (id: string | null) => void }) {
  return (
    <div className="hm-pv__cards">
      {questions.map(question => {
        const flipped = question.id === flippedId;
        return (
          <div key={question.id} role="button" tabIndex={0} aria-pressed={flipped} onClick={() => onFlip(flipped ? null : question.id)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') onFlip(flipped ? null : question.id); }} className="hm-pv__card">
            <p className="hm-pv__kind">{flipped ? 'Solution' : 'Flashcard: tap to reveal the solution'}</p>
            {flipped
              ? <div className="text-[0.9375rem] leading-relaxed">{question.explanation ? <MathRenderer content={question.explanation} /> : <p>A verified step-by-step solution has not yet been added for this question.</p>}</div>
              : <div className="text-lg font-bold leading-relaxed"><MathRenderer content={question.content} /></div>}
          </div>
        );
      })}
    </div>
  );
}

function Mock({ questions, answers, results, onAnswer }: { questions: Question[]; answers: Record<string, number>; results: Record<string, Result>; onAnswer: (question: Question, index: number) => void }) {
  if (!questions.length) return <p className="hm-pv__note">This chapter has verified reading content, but no answer-keyed questions for a scored mock yet.</p>;
  const completed = questions.every(question => results[question.id]); const score = questions.filter(question => results[question.id]?.isCorrect).length;
  return (
    <div className="grid gap-8">
      <div className="hm-pv__head">
        <div className="grid gap-1">
          <p className="hm-pv__kind">Free chapter mock</p>
          <h2>{questions.length} questions from this chapter</h2>
        </div>
        <b>{completed ? `${score}/${questions.length}` : 'In progress'}</b>
      </div>
      <ol className="hm-pv__mock">
        {questions.map((question, number) => (
          <li key={question.id}>
            <div className="font-bold">{number + 1}. <MathRenderer content={question.content} /></div>
            <div className="hm-pv__options">
              {question.options.map((option, index) => (
                <div key={option} role="button" tabIndex={0} aria-pressed={answers[question.id] === index} aria-disabled={!!results[question.id]} onClick={() => !results[question.id] && onAnswer(question, index)} onKeyDown={event => { if (!results[question.id] && (event.key === 'Enter' || event.key === ' ')) onAnswer(question, index); }} className="hm-pv__option"><MathRenderer content={option} /></div>
              ))}
            </div>
            {results[question.id] && <p className={`hm-pv__verdict ${results[question.id].isCorrect ? 'hm-pv__verdict--ok' : 'hm-pv__verdict--miss'}`}>{results[question.id].isCorrect ? 'Correct' : 'Review the solution in Practice.'}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}
