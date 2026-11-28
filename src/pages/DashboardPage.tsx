import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Nástěnka" />
      <EmptyState title="Zatím nemáš žádné předměty">
        Předměty, import a ukázková data přibydou v dalším milníku.
      </EmptyState>
    </>
  );
}
