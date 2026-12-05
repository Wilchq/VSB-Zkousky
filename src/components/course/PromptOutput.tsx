import { Copy, ExternalLink } from 'lucide-react';
import { copyToClipboard } from '../browser';
import { buttonClass, inputClass } from '../styles';
import { toast } from '../../store/toast';

export const CLAUDE_NEW_CHAT_URL = 'https://claude.ai/new';

/** Hotový prompt: náhled, Kopírovat prompt, Otevřít Claude a krátký postup. */
export function PromptOutput({ prompt, ready, notReadyText, rows = 12 }: { prompt: string; ready: boolean; notReadyText: string; rows?: number }) {
  async function copy() {
    const ok = await copyToClipboard(prompt);
    toast(ok ? 'Prompt zkopírován do schránky.' : 'Kopírování se nepovedlo – označ text ručně.', ok ? 'success' : 'error');
  }
  return (
    <div>
      <label htmlFor="course-prompt" className="mb-1.5 block text-sm font-semibold">
        Hotový prompt
      </label>
      <textarea
        id="course-prompt"
        readOnly
        rows={rows}
        value={ready ? prompt : ''}
        placeholder={notReadyText}
        className={`${inputClass} font-mono !text-[13px] leading-relaxed`}
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={buttonClass('primary', 'md')} disabled={!ready} onClick={() => void copy()}>
          <Copy size={18} aria-hidden="true" />
          Kopírovat prompt
        </button>
        <a href={CLAUDE_NEW_CHAT_URL} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary', 'md')}>
          <ExternalLink size={18} aria-hidden="true" />
          Otevřít Claude
        </a>
      </div>
      <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-muted">
        <li>V novém chatu zapni <strong className="text-text">vyhledávání na webu</strong>.</li>
        <li>Vlož prompt a odešli.</li>
        <li>Claude najde zdroje a navrhne varianty – napiš, kterou chceš (klidně s úpravou).</li>
        <li>
          Zkopíruj JSON z odpovědi a stiskni <kbd className="rounded border border-border px-1 font-mono text-xs">Ctrl+V</kbd> kdekoli na stránce Kurzy
          nebo Import. Když kurz přijde po částech, vlož každou část zvlášť – doplní se do stejného kurzu.
        </li>
      </ol>
    </div>
  );
}
