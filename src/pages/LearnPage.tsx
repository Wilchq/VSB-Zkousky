import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';

export default function LearnPage() {
  return (
    <>
      <PageHeader title="Učit se" />
      <EmptyState title="Připravujeme">Tato část přibyde v dalších milnících.</EmptyState>
    </>
  );
}
