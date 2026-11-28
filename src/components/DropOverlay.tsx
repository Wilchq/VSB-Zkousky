import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { usePendingImport } from '../store/importFile';

const ACCEPTED = /\.(zip|json|csv|tsv|txt)$/i;

function hasFiles(e: DragEvent): boolean {
  return !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
}

/**
 * Přetažení souboru (.zip, .json, .csv) kamkoli do okna otevře import s náhledem.
 * Vykresluje se jen v běžném rozvržení – během sezení učení se přetažení ignoruje.
 * Přetažení do editoru (obrázky) má přednost – ten událost zastaví.
 */
export function DropOverlay() {
  const [active, setActive] = useState(false);
  const depth = useRef(0);
  const navigate = useNavigate();
  const setPending = usePendingImport((s) => s.set);

  useEffect(() => {
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current++;
      setActive(true);
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setActive(false);
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e) && !e.defaultPrevented) e.preventDefault();
    };
    const onDrop = (e: DragEvent) => {
      depth.current = 0;
      setActive(false);
      if (!hasFiles(e) || e.defaultPrevented) return;
      e.preventDefault();
      const file = [...(e.dataTransfer?.files ?? [])].find((f) => ACCEPTED.test(f.name));
      if (!file) return;
      setPending(file);
      navigate('/import');
    };
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('dragover', onOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('drop', onDrop);
    };
  }, [navigate, setPending]);

  if (!active) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] grid place-items-center bg-accent/15 p-6 backdrop-blur-[2px]" aria-hidden="true">
      <div className="rounded-3xl border-4 border-dashed border-accent bg-surface px-10 py-8 text-center shadow-2xl">
        <Upload size={40} className="mx-auto text-accent" />
        <p className="mt-3 text-xl font-bold">Pusť soubor pro import</p>
        <p className="mt-1 text-sm text-muted">Studijní balíček .zip, JSON nebo CSV</p>
      </div>
    </div>
  );
}
