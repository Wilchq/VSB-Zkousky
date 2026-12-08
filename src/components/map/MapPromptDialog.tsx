import { Copy, ExternalLink } from 'lucide-react';
import { Modal } from '../Modal';
import { copyToClipboard } from '../browser';
import { CLAUDE_NEW_CHAT_URL } from '../course/PromptOutput';
import { buttonClass, inputClass } from '../styles';
import { toast } from '../../store/toast';

/** „Nechat Clauda propojit“: prompt s osnovou předmětu, kopírování, odkaz na Clauda a postup. */
export function MapPromptDialog({ open, prompt, onClose }: { open: boolean; prompt: string; onClose: () => void }) {
  async function copy() {
    const ok = await copyToClipboard(prompt);
    toast(ok ? 'Prompt s osnovou zkopírován do schránky.' : 'Kopírování se nepovedlo – označ text ručně.', ok ? 'success' : 'error');
  }
  return (
    <Modal open={open} title="Nechat Clauda propojit" onClose={onClose} wide>
      <p className="text-sm text-muted">
        Prompt obsahuje osnovu předmětu (okruhy, lekce, pojmy, nadpisy skript a uzly, které už v mapě jsou). Claude z ní navrhne uzly a vazby –
        hlavně napříč okruhy. Nic z mapy se nesmaže, ruční úpravy a pozice zůstanou.
      </p>
      <label htmlFor="map-prompt" className="mt-3 mb-1.5 block text-sm font-semibold">
        Prompt s osnovou
      </label>
      <textarea id="map-prompt" readOnly rows={10} value={prompt} className={`${inputClass} font-mono !text-[13px] leading-relaxed`} onFocus={(e) => e.currentTarget.select()} />
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={buttonClass('primary', 'md')} onClick={() => void copy()}>
          <Copy size={18} aria-hidden="true" />
          Kopírovat prompt
        </button>
        <a href={CLAUDE_NEW_CHAT_URL} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary', 'md')}>
          <ExternalLink size={18} aria-hidden="true" />
          Otevřít Claude
        </a>
      </div>
      <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-muted">
        <li>Vlož prompt do nového chatu a odešli.</li>
        <li>
          Zkopíruj JSON z odpovědi a stiskni <kbd className="rounded border border-border px-1 font-mono text-xs">Ctrl+V</kbd> kdekoli na stránce
          mapy (nebo na Importu).
        </li>
        <li>V náhledu uvidíš, kolik uzlů a vazeb přibude; po potvrzení se mapa doplní.</li>
      </ol>
    </Modal>
  );
}
