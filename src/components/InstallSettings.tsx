import { MonitorDown } from 'lucide-react';
import { useInstallPrompt } from './install';
import { buttonClass, cardClass } from './styles';
import { toast } from '../store/toast';

/** Instalace aplikace na PC (Chrome/Edge). Když už běží nainstalovaná, jen to oznámí. */
export function InstallSettings() {
  const { available, standalone, install } = useInstallPrompt();
  return (
    <section id="instalace" className={`${cardClass} mt-4 scroll-mt-6 p-5`}>
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <MonitorDown size={20} aria-hidden="true" />
        Instalace
      </h2>
      <p className="mt-1 text-muted">Nainstalovaná aplikace se otevírá ve vlastním okně, má ikonu na ploše a funguje i offline.</p>
      {standalone ? (
        <p className="mt-3 text-sm font-medium text-success">Aplikace běží nainstalovaná ve vlastním okně.</p>
      ) : available ? (
        <button
          type="button"
          className={buttonClass('primary', 'md', 'mt-3')}
          onClick={async () => {
            const ok = await install();
            if (ok) toast('Aplikace byla nainstalována.', 'success');
          }}
        >
          <MonitorDown size={18} aria-hidden="true" />
          Nainstalovat aplikaci
        </button>
      ) : (
        <p className="mt-3 text-sm">
          V Chrome nebo Edge klikni na ikonu instalace vpravo v adresním řádku (obrazovka se šipkou), případně v menu ⋮ zvol{' '}
          <strong>Uložit a sdílet → Nainstalovat stránku jako aplikaci</strong> (Chrome) nebo <strong>Aplikace → Nainstalovat tento web jako aplikaci</strong>{' '}
          (Edge).
        </p>
      )}
    </section>
  );
}
