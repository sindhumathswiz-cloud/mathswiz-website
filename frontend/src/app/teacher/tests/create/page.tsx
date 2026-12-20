import { requireTeacherPremium } from '@/lib/teacher-guard';
import TestsCreateClient from './TestsCreateClient';

export default async function TeacherTestsCreatePage() {
  const locked = await requireTeacherPremium('Test & Exam Engine is locked', 'Premium teachers can build, assign, and analyse class assessments from this workspace.');
  if (locked) return <div className="min-h-screen bg-background p-8">{locked}</div>;
  return <TestsCreateClient />;
}
