import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';

export default function SubjectsPage() {
  return (
    <>
      <PageHeader title="Předměty" />
      <EmptyState title="Připravujeme">Tato část přibyde v dalších milnících.</EmptyState>
    </>
  );
}
