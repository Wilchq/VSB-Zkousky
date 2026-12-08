import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, BookOpen, BookOpenText, Copy, FileArchive, FileText, Network, Upload } from 'lucide-react';
import { BackLink } from '../components/BackLink';
import { copyToClipboard } from '../components/browser';
import { PageHeader } from '../components/PageHeader';
import { buttonClass, cardClass } from '../components/styles';
import { BOOK_PROMPT, MAP_PROMPT_TEMPLATE, PACKAGE_PROMPT, SCRIPT_PROMPT, TEXT_PROMPT } from '../lib/import/prompt';
import { LESSON_SAMPLE_JSON, SAMPLE_IMPORT_JSON } from '../lib/import/sampleJson';
import { toast } from '../store/toast';

const RULES: [string, string, string][] = [
  ['verze', 'kořen', 'povinné, 1 až 5; pole pro obrázky a „zdroj“ od verze 2, styl a lekce od verze 3, kurz a blok ukol od verze 4, mapa jen ve verzi 5'],
  ['kurz', 'kořen', 'volitelné (verze 4); { varianta, popis, cil: [1–10], zdroje: [{ nazev, url: https://…, popis? }] } – soubor pak založí nebo doplní kurz, ne předmět'],
  ['styl, stylZduvodneni', 'kořen, lekce', 'volitelné (verze 3); styl = porozumeni | pamet | mix, zdůvodnění 1–2 věty'],
  ['predmet', 'kořen', 'povinné, neprázdný text'],
  ['okruhy', 'kořen', 'povinné, aspoň 1 okruh'],
  ['nazev', 'okruh', 'povinné'],
  ['obrazky', 'okruh', 'volitelné; galerie okruhu – [{ soubor, popis, zdroj? }]'],
  ['soubor', 'položka galerie', 'povinné; obrazky/<název>.<webp|png|jpg|jpeg|svg>, název jen [a-z0-9_-]; v okruhu unikátní'],
  ['popis', 'položka galerie', 'povinné, neprázdné – co je na obrázku (popisek i alternativní text)'],
  ['poznamky, karty', 'okruh', 'volitelné (výchozí prázdné)'],
  ['nadpis, obsah', 'poznámka', 'povinné; obsah je Markdown'],
  ['zdroj', 'galerie, poznámka, karta, lekce', 'volitelné; odkud informace je, např. „Přednáška 3, str. 12“; „https://…“ nebo „Název – https://…“ se zobrazí jako odkaz (jen http(s))'],
  ['id', 'poznámka, karta', 'v importu volitelné, v content/ povinné; [a-z0-9-]+, unikátní'],
  ['typ', 'karta', 'flashcard | mcq | truefalse | open | doplnovacka (jen verze 3)'],
  ['otazka', 'karta', 'povinné u všech typů kromě doplnovacka'],
  ['text', 'karta doplnovacka', 'povinné; text s mezerami {{odpověď}} nebo {{odpověď::nápověda}}, každá mezera = samostatná karta (nejvýš 20)'],
  ['odpoved', 'karta', 'povinné u flashcard a open'],
  ['moznosti', 'karta', 'povinné u mcq, 2–6 neprázdných a unikátních položek'],
  ['spravna', 'karta', 'mcq: celé číslo od 0 (index v moznosti); truefalse: true / false'],
  ['obrazek', 'karta', 'volitelné; cesta k obrázku zobrazenému u otázky'],
  ['obrazekPopis', 'karta', 'volitelné; alternativní text obrázku karty – nesmí prozradit odpověď'],
  ['vysvetleni, stitky', 'karta', 'volitelné u všech typů'],
  ['lekce, stranka', 'karta', 'volitelné (verze 3); id lekce a stránky, kde je výklad – karta čeká, než lekci dočteš'],
  ['lekce', 'okruh', 'volitelné (verze 3); lekce učebnice – viz záložka „Učebnice (lekce)“ a její ukázka'],
  ['id, nazev, cil, stranky', 'lekce', 'povinné; cíl 1–6 bodů, stránky 1–30, každá s id a bloky'],
  ['predpoklady, navaznosti', 'lekce', 'volitelné; id jiných lekcí, předpoklady nesmí tvořit kruh'],
  ['proc, minuty, obtiznost, zdroj', 'lekce', 'volitelné; obtížnost 1–3, minuty 3–60'],
  ['bloky', 'stránka', 'text, odhadni, proc, kontrola, vlastnimi-slovy, kroky, rozbal, pomucka, hacek, shrnuti, pojmy, ukol (verze 4: zadani, napoveda?, reseni)'],
];

type PromptTab = 'package' | 'book' | 'script' | 'text' | 'map';

const TAB_PARAM: Record<string, PromptTab> = { balicek: 'package', ucebnice: 'book', skripta: 'script', text: 'text', mapa: 'map' };
const PARAM_OF: Record<PromptTab, string> = { package: 'balicek', book: 'ucebnice', script: 'skripta', text: 'text', map: 'mapa' };
const PROMPTS: Record<PromptTab, string> = { package: PACKAGE_PROMPT, book: BOOK_PROMPT, script: SCRIPT_PROMPT, text: TEXT_PROMPT, map: MAP_PROMPT_TEMPLATE };

async function copy(text: string, what: string) {
  const ok = await copyToClipboard(text);
  toast(ok ? `${what} zkopírován do schránky.` : 'Kopírování se nepovedlo – označ text ručně.', ok ? 'success' : 'error');
}

export default function ImportHelpPage() {
  const [params, setParams] = useSearchParams();
  const tab = TAB_PARAM[params.get('tab') ?? ''] ?? 'package';
  const setTab = (t: PromptTab) => setParams({ tab: PARAM_OF[t] }, { replace: true });
  const prompt = PROMPTS[tab];

  return (
    <div className="mx-auto max-w-4xl">
      <BackLink to="/import" label="Import" />
      <PageHeader title="Nápověda k importu" description="Jak dostat studijní materiály (i s obrázky) do aplikace." />

      <ol className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          ['1', 'Pošli materiály Claudovi', 'PDF přednášek, prezentace, fotky poznámek nebo text – spolu s promptem níže.'],
          ['2', 'Stáhni ZIP', 'Claude vytvoří studijní balíček (poznámky, karty a obrázky) v jednom souboru .zip.'],
          ['3', 'Přetáhni ho sem', 'Pusť soubor kamkoli do okna aplikace, zkontroluj náhled a potvrď Importovat.'],
        ].map(([n, title, text]) => (
          <li key={n} className={`${cardClass} p-4`}>
            <span className="grid size-8 place-items-center rounded-full bg-accent font-bold text-accent-contrast">{n}</span>
            <p className="mt-2 font-semibold">{title}</p>
            <p className="text-sm text-muted">{text}</p>
          </li>
        ))}
      </ol>

      <div className="space-y-6">
        <section className={`${cardClass} p-5`}>
          <h2 className="text-lg font-bold">Prompt pro Clauda</h2>
          <div role="tablist" aria-label="Typ promptu" className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1 md:grid-cols-3 xl:grid-cols-5">
            {(
              [
                ['package', 'Balíček s obrázky', FileArchive],
                ['book', 'Učebnice (lekce)', BookOpen],
                ['script', 'Skripta z prezentace', BookOpenText],
                ['text', 'Jen text (JSON)', FileText],
                ['map', 'Myšlenková mapa', Network],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`flex min-h-10 items-center justify-center gap-2 rounded-lg px-2 text-sm font-semibold ${tab === id ? 'bg-surface shadow-sm' : 'text-muted hover:text-text'}`}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <p className="mt-3 text-sm">
            Pro <strong>výklad ke čtení</strong> použij prompt Učebnice, pro <strong>rychlé přečtení celé látky</strong> Skripta z prezentace. Pro{' '}
            <strong>rychlé karty a poznámky</strong> Balíček s obrázky.
          </p>
          <p className="mt-1 text-sm text-muted">
            {tab === 'package'
              ? 'Claude zpracuje přiložené materiály do souboru .zip s poznámkami, kartami a obrázky. Na místo „[NÁZEV PŘEDMĚTU]“ napiš název předmětu.'
              : tab === 'book'
                ? 'Claude z materiálů sestaví lekce ke čtení (s otázkami na porozumění) a karty navázané na lekce – vše v jednom souboru .zip. Na místo „[NÁZEV PŘEDMĚTU]“ napiš název předmětu.'
                : tab === 'script'
                  ? 'Jedna prezentace = jeden okruh s poznámkami jako souvislý text. Doplň název předmětu (u všech přednášek stejný) a číslo s tématem přednášky. Bez obrázků vznikne JSON k vložení, s obrázky ZIP. Pokračování dlouhé přednášky se stejným „nazev“ okruhu se doplní do stejného okruhu. Čti v Učebnici → předmět → Skripta.'
                  : tab === 'map'
                    ? 'Claude propojí látku předmětu do myšlenkové mapy (import verze 5). Tady je jen šablona – prompt s osnovou tvého předmětu (okruhy, lekce, pojmy, nadpisy skript) zkopíruješ v Učebnici → předmět → Mapa → „Nechat Clauda propojit“. Import mapy nic nesmaže a nezmění ruční úpravy ani pozice.'
                    : 'Když Claude nemůže vytvářet soubory: odpoví jen JSON bez obrázků, který vložíš na stránce Import (Ctrl+V). Na místo „[NÁZEV PŘEDMĚTU]“ napiš předmět a na konec vlož poznámky.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={buttonClass('primary')} onClick={() => void copy(prompt, 'Prompt')}>
              <Copy size={18} aria-hidden="true" />
              Zkopírovat
            </button>
            <Link to="/import" className={buttonClass('secondary')}>
              <Upload size={18} aria-hidden="true" />
              Otevřít Import
            </Link>
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-medium text-accent">Zobrazit celý prompt</summary>
            <pre tabIndex={0} aria-label="Text promptu" className="mt-2 max-h-96 overflow-auto rounded-xl bg-surface-2 p-3 text-xs leading-relaxed whitespace-pre-wrap">{prompt}</pre>
          </details>
        </section>

        <section className={`${cardClass} p-5`}>
          <h2 className="text-lg font-bold">Tipy</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Velké materiály zpracovávej po přednáškách – vznikne víc menších balíčků.</li>
            <li>U všech balíčků jednoho předmětu drž stejný název předmětu – skončí v jednom předmětu a okruhy se sloučí.</li>
            <li>Opakovaný import stejného nebo opraveného balíčku nevytvoří duplikáty a zachová postup učení.</li>
            <li>Po importu namátkou zkontroluj fakta – i AI se může splést.</li>
          </ul>
        </section>

        <section className={`${cardClass} p-5`}>
          <h2 className="text-lg font-bold">Tři cesty, jak přidávat materiály</h2>
          <ul className="mt-2 space-y-2">
            <li>
              <strong>A – Claude v chatu:</strong> prompt výše → ZIP → přetáhnout do aplikace. Běžné použití.
            </li>
            <li>
              <strong>B – Claude Code lokálně:</strong> materiály do složky <code>materialy/</code> (mimo git), Claude Code připraví balíček v{' '}
              <code>balicky/</code>, zkontroluje ho <code>npm run balicek:check</code> a zabalí <code>npm run balicek:pack</code>. Vhodné pro hodně materiálů najednou.
            </li>
            <li>
              <strong>C – Claude Code do <code>content/</code>:</strong> obsah přímo v repozitáři. Repozitář je <strong>veřejný</strong> – texty a obrázky
              převzaté z přednášek tam nepatří (autorská práva), jen vlastní texty. Pro ostatní použij cestu A nebo B.
            </li>
          </ul>
        </section>

        <section role="note" className="rounded-2xl border-2 border-warning bg-warning/10 p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <AlertTriangle size={22} className="text-warning" aria-hidden="true" />
            Zpětná lomítka ve vzorcích zdvoj
          </h2>
          <p className="mt-2">
            V JSON musí být <strong>každé zpětné lomítko zdvojené</strong>: <code>{String.raw`"$\\frac{a}{b}$"`}</code>, <code>{String.raw`"$\\sqrt{2}$"`}</code>. Nový
            řádek se píše jako <code>\n</code>.
          </p>
          <p className="mt-2 text-sm">
            Aplikace většinu nezdvojených lomítek opraví sama a upozorní tě. Výjimkou jsou příkazy začínající na <code>\n</code> (např. <code>\neq</code>,{' '}
            <code>\nabla</code>) – ty se změní na nový řádek, proto je zkontroluj v náhledu.
          </p>
        </section>

        <section className={`${cardClass} p-5`}>
          <h2 className="text-lg font-bold">Formát (verze 1–4)</h2>
          <p className="mt-1 text-sm text-muted">
            Balíček = ZIP s <code>balicek.json</code> v kořeni a složkou <code>obrazky/</code>. Verze 1 (jen texty) a 2 se dál přijímají beze změny.
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="py-2 pr-3 font-semibold">Pole</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Kde</th>
                  <th scope="col" className="py-2 font-semibold">Pravidlo</th>
                </tr>
              </thead>
              <tbody>
                {RULES.map(([field, where, rule]) => (
                  <tr key={field + where} className="border-b border-border last:border-0">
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
              Markdown a vzorce KaTeX (<code>$…$</code> v řádku, <code>$$…$$</code> jako blok) fungují ve všech textových polích. Obrázek v Markdownu:{' '}
              <code>![popis](obrazky/soubor.webp)</code>.
            </li>
            <li>Každý odkazovaný obrázek musí v balíčku existovat. Soubor, na který nic neodkazuje, se neimportuje.</li>
            <li>Limity: balíček do 200 MB, nejvýš 500 obrázků, jeden obrázek do 10 MB. Velké obrázky se samy převedou na WebP.</li>
            <li>Předmět a okruh se párují podle názvu, karta podle id nebo otázky, obrázek v galerii podle cesty. Import nikdy nic nemaže.</li>
            <li>CSV: „otázka;odpověď;vysvětlení“, oddělovač středník, čárka nebo tabulátor; všechny řádky jsou kartičky.</li>
          </ul>
        </section>

        <SampleSection title="Ukázka balicek.json (verze 3)" json={SAMPLE_IMPORT_JSON} />
        <SampleSection title="Ukázka učebnice – lekce se všemi bloky" json={LESSON_SAMPLE_JSON} />
      </div>
    </div>
  );
}

function SampleSection({ title, json }: { title: string; json: string }) {
  return (
    <section className={`${cardClass} p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">{title}</h2>
        <button type="button" className={buttonClass('secondary', 'sm')} onClick={() => void copy(json, 'Ukázkový JSON')}>
          <Copy size={16} aria-hidden="true" />
          Zkopírovat ukázkový JSON
        </button>
      </div>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-medium text-accent">Zobrazit JSON</summary>
        <pre tabIndex={0} aria-label={title} className="mt-2 max-h-96 overflow-auto rounded-xl bg-surface-2 p-3 text-xs leading-relaxed">
          <code>{json}</code>
        </pre>
      </details>
    </section>
  );
}
