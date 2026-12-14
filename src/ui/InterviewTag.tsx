import { INTERVIEW_NOTES } from '../content/interview';
import { RichText } from './RichText';
import '../styles/interview.css';

/** Etykieta „Częste na rozmowach” przy pytaniu albo zadaniu (treść w src/content/interview.ts). */
export function InterviewTag({ id, compact = false }: { id: string; compact?: boolean }) {
  const note = INTERVIEW_NOTES[id];
  if (!note) return null;
  if (compact) return <span className="interview-pill interview-pill-small" title="Częste na rozmowach">rozmowa</span>;
  return (
    <div className="interview-tag">
      <span className="interview-pill">Częste na rozmowach</span>
      <span className="interview-note"><RichText text={note} /></span>
    </div>
  );
}
