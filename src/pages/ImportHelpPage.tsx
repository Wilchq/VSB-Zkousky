import { Link } from 'react-router-dom';
import { AlertTriangle, Copy, Upload } from 'lucide-react';
import { BackLink } from '../components/BackLink';
import { copyToClipboard } from '../components/browser';
import { PageHeader } from '../components/PageHeader';
import { buttonClass, cardClass } from '../components/styles';
import { AI_PROMPT } from '../lib/import/prompt';
import { SAMPLE_IMPORT_JSON } from '../lib/import/sampleJson';
import { toast } from '../store/toast';

const RULES: [string, string, string][] = [
  ['verze', 'kořen', 'povinné, číslo 1'],
  ['predmet', 'kořen', 'povinné, neprázdný text'],
  ['okruhy', 'kořen', 'povinné, aspoň 1 okruh'],
  ['nazev', 'okruh', 'povinné'],
  ['poznamky, karty', 'okruh', 'volitelné (výchozí prázdné)'],
  ['nadpis, obsah', 'poznámka', 'povinné; obsah je Markdown'],
  ['id', 'poznámka, karta', 'v importu volitelné, v content/ povinné; [a-z0-9-]+, unikátní'],
  ['typ', 'karta', 'flashcard | mcq | truefalse | open'],
  ['otazka', 'karta', 'povinné u všech typů'],
  ['odpoved', 'karta', 'povinné u flashcard a open'],
  ['moznosti', 'karta', 'povinné u mcq, 2–6 neprázdných a unikátních položek'],
  ['spravna', 'karta', 'mcq: celé číslo od 0 (index v moznosti); truefalse: true / false'],
  ['vysvetleni, stitky', 'karta', 'volitelné u všech typů'],
];

async function copy(text: string, what: string) {
  const ok = await copyToClipboard(text);
  toast(ok ? `${what} zkopírován do schránky.` : 'Kopírování se nepovedlo – označ text ručně.', ok ? 'success' : 'error');
}

export default function ImportHelpPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <BackLink to="/import" label="Import" />
      <PageHeader title="Nápověda k importu" description="Jak dostat studijní materiály do aplikace." />

      <div className="space-y-6">
        <section className={`${cardClass} p-5`}>
          <h2 className="text-lg font-bold">1. Cesta: Claude v chatu → vložit JSON</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Zkopíruj prompt pro AI a vlož ho do chatu s Claudem.</li>
            <li>Na místo „[NÁZEV PŘEDMĚTU]“ napiš předmět a na konec vlož své poznámky.</li>
            <li>Odpověď (JSON) zkopíruj, otevři Import a vlož ji. Aplikace sama odstraní text okolo i obalení ```json.</li>
            <li>Zkontroluj náhled a potvrď. Opakovaný import nevytvoří duplikáty – existující karty se jen aktualizují a postup učení zůstane.</li>
          </ol>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={buttonClass('primary')} onClick={() => void copy(AI_PROMPT, 'Prompt')}>
              <Copy size={18} aria-hidden="true" />
              Zkopírovat prompt pro AI
            </button>
            <button type="button" className={buttonClass('secondary')} onClick={() => void copy(SAMPLE_IMPORT_JSON, 'Ukázkový JSON')}>
              <Copy size={18} aria-hidden="true" />
              Zkopírovat ukázkový JSON
            </button>
            <Link to="/import" className={buttonClass('secondary')}>
              <Upload size={18} aria-hidden="true" />
              Otevřít Import
            </Link>
          </div>
        </section>

        <section className={`${cardClass} p-5`}>
          <h2 className="text-lg font-bold">2. Cesta: Claude Code → složka content/</h2>
          <p className="mt-2">
            V repozitáři požádej Claude Code, ať tvoje poznámky převede do souboru <code>content/nazev-predmetu.json</code>. Postup je popsaný v
            souboru <code>CLAUDE.md</code>: každá karta a poznámka má povinné <code>id</code> (např. <code>bio-bunka-1</code>), které se nikdy
            nemění, a před pushem se spustí <code>npm run validate:content</code>. Po nasazení aplikace při startu obsah sama sloučí.
          </p>
          <p className="mt-2 text-sm text-muted">Pozor: na bezplatném GitHub účtu je repozitář veřejný, obsah content/ uvidí kdokoli.</p>
        </section>

        <section role="note" className="rounded-2xl border-2 border-warning bg-warning/10 p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-warning">
            <AlertTriangle size={22} aria-hidden="true" />
            Zpětná lomítka ve vzorcích zdvoj
          </h2>
          <p className="mt-2">
            V JSON musí být <strong>každé zpětné lomítko zdvojené</strong>: <code>{String.raw`"$\\frac{a}{b}$"`}</code>, <code>{String.raw`"$\\sqrt{2}$"`}</code>. Nový
            řádek se píše jako <code>\n</code>.
          </p>
          <p className="mt-2 text-sm">
            Aplikace většinu nezdvojených lomítek opraví sama a upozorní tě. Výjimkou jsou příkazy začínající na <code>\n</code> (např.{' '}
            <code>\neq</code>, <code>\nabla</code>) – ty se změní na nový řádek, proto je zkontroluj v náhledu.
          </p>
        </section>

        <section className={`${cardClass} p-5`}>
          <h2 className="text-lg font-bold">Formát (verze 1)</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="py-2 pr-3 font-semibold">Pole</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Kde</th>
                  <th scope="col" className="py-2 font-semibold">Pravidlo</th>
                </tr>
              </thead>
              <tbody>
                {RULES.map(([field, where, rule]) => (
                  <tr key={field} className="border-b border-border last:border-0">
                    <td className="py-2 pr-3 font-mono">{field}</td>
                    <td className="py-2 pr-3">{where}</td>
                    <td className="py-2">{rule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            <li>
              Markdown a vzorce KaTeX (<code>$…$</code> v řádku, <code>$$…$$</code> jako blok) fungují ve všech textových polích.
            </li>
            <li>Předmět a okruh se párují podle názvu (velikost písmen a mezery nevadí, diakritika ano).</li>
            <li>Karta se páruje podle id, jinak podle textu otázky v okruhu. Import nikdy nic nemaže.</li>
            <li>CSV: „otázka;odpověď;vysvětlení“, oddělovač středník, čárka nebo tabulátor; všechny řádky jsou kartičky.</li>
          </ul>
        </section>

        <section className={`${cardClass} p-5`}>
          <h2 className="text-lg font-bold">Ukázkový JSON</h2>
          <pre className="mt-3 max-h-96 overflow-auto rounded-xl bg-surface-2 p-3 text-xs leading-relaxed">
            <code>{SAMPLE_IMPORT_JSON}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
