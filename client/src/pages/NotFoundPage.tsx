import { Link } from 'react-router-dom';
import { buttonClass } from '../components/common/Button';
import { EmptyState } from '../components/common/States';

export function NotFoundPage() {
  return (
    <EmptyState
      title="This page does not exist"
      action={
        <Link to="/" className={buttonClass()}>
          Go to the overview
        </Link>
      }
    />
  );
}
