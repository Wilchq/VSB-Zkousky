import { useEffect, useState } from 'react';
import { Modal } from './Modal';

interface Group {
  title: string;
  items: [keys: string[], description: string][];
}

const GROUPS: Group[] = [
  { title: 'Kdekoli', items: [[['?'], 'Tento přehled klávesových zkratek']] },
  {
    title: 'Čtení (skripta, okruh, lekce)',
    items: [
      [['Z'], 'Zakrýt klíčová slova / zobrazit vše'],
      [['Enter'], 'Odkrýt zakryté místo (nebo klik)'],
    ],
  },
  {
    title: 'Opakování kartiček',
    items: [
      [['Mezerník', 'Enter'], 'Otočit kartu / ukázat odpověď'],
      [['1', '2', '3', '4'], 'Hodnocení Znovu / Těžké / Dobré / Snadné'],
      [['1–9'], 'Výběr možnosti (výběr z možností, pravda/nepravda)'],
      [['Enter'], 'Po správné odpovědi = Dobré, po chybné = Pokračovat'],
      [['O'], 'Otevřít obrázek u otázky'],
      [['Esc'], 'Ukončit sezení (s potvrzením)'],
    ],
  },
  {
    title: 'Prohlížeč obrázků',
    items: [
      [['+', '−'], 'Přiblížit / oddálit (také kolečko myši, dvojklik)'],
      [['0'], 'Přizpůsobit oknu'],
      [['←', '→'], 'Předchozí / další obrázek'],
      [['Esc'], 'Zavřít'],
    ],
  },
  {
    title: 'Kvíz',
    items: [
      [['1–9'], 'Výběr možnosti'],
      [['Enter'], 'Další otázka / ukázat správnou odpověď'],
      [['Ctrl', 'Enter'], 'Ukázat správnou odpověď z pole odpovědi'],
      [['1', '2'], 'Měl jsem pravdu / Neměl jsem pravdu'],
      [['Esc'], 'Přerušit kvíz'],
    ],
  },
  {
    title: 'Import a editory',
    items: [
      [['Ctrl', 'V'], 'Import: vložit JSON ze schránky (mimo textové pole)'],
      [['Ctrl', 'V'], 'Editor poznámky a karty: vložit obrázek ze schránky'],
    ],
  },
];

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
}

/** Dialog s přehledem klávesových zkratek – otevírá se klávesou „?“. */
export function ShortcutsHost() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Klávesové zkratky" wide>
      <div className="grid gap-6 sm:grid-cols-2">
        {GROUPS.map((g) => (
          <section key={g.title}>
            <h3 className="mb-2 font-semibold">{g.title}</h3>
            <dl className="space-y-2 text-sm">
              {g.items.map(([keys, desc]) => (
                <div key={desc} className="flex items-start justify-between gap-3">
                  <dt className="flex shrink-0 flex-wrap gap-1">
                    {keys.map((k) => (
                      <kbd key={k} className="rounded-md border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-xs font-semibold">
                        {k}
                      </kbd>
                    ))}
                  </dt>
                  <dd className="text-right text-muted">{desc}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}
