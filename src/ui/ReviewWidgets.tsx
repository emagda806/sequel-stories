import { PATHS } from '../content/paths';
import { REVIEWS } from '../content/review';
import { pathReviewStats, reviewCatalog, todayCount } from '../engine/review';
import { today, useProgress } from '../state/progress';
import { href } from './router';

const CATALOG = reviewCatalog(PATHS, REVIEWS);

/** Akapit do dymku Tosi na mapie: ile powtórek czeka dziś. */
export function ReviewNote() {
  const progress = useProgress();
  if (!progress.review || Object.keys(progress.review.items).length === 0) return null;
  const n = todayCount(progress.review, today());
  return (
    <p className="review-note">
      {n > 0 ? (
        <>
          <strong>Dziś w koszyku: {n}</strong>{' '}
          <a className="btn btn-small btn-accent" href={href({ name: 'review' })}>Zacznij powtórki</a>
        </>
      ) : (
        <strong>Na dziś wszystko powtórzone</strong>
      )}
    </p>
  );
}

/** Mały wskaźnik przy alejce: utrwalone / wszystkie elementy powtórek ścieżki. */
export function PathReviewMeter({ pathId }: { pathId: number }) {
  const progress = useProgress();
  const s = pathReviewStats(CATALOG, progress.review, pathId, today());
  if (!s.total || !s.active) return null;
  return (
    <span className="node-review" title={`Utrwalone (odstęp 14 dni lub dłuższy): ${s.consolidated} z ${s.total} elementów powtórek`}>
      utrwalone {s.consolidated}/{s.total}
    </span>
  );
}
