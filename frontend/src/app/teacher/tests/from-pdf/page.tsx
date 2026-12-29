import { requireTeacherPremium } from '@/lib/teacher-guard';
import FromPdfClient from './FromPdfClient';

export default async function TeacherTestFromPdfPage() {
  const locked = await requireTeacherPremium('Test & Exam Engine is locked', 'Premium teachers can turn a question paper PDF into an online test.');
  if (locked) return <div className="min-h-screen bg-background p-8">{locked}</div>;
  return <FromPdfClient />;
}
