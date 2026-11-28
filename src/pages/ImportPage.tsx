import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';

export default function ImportPage() {
  return (
    <>
      <PageHeader title="Import" />
      <EmptyState title="Import přibude v dalším milníku">Zatím můžeš předměty, okruhy, poznámky a karty vytvářet ručně.</EmptyState>
    </>
  );
}
