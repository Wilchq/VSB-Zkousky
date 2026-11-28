import { Link } from 'react-router-dom';
import { EmptyState } from '../components/EmptyState';

export default function NotFoundPage() {
  return (
    <EmptyState title="Tahle stránka neexistuje">
      <Link to="/" className="font-semibold text-accent underline">
        Zpět na nástěnku
      </Link>
    </EmptyState>
  );
}
