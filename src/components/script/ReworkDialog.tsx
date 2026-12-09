import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Copy, ExternalLink } from 'lucide-react';
import { Modal } from '../Modal';
import { copyToClipboard } from '../browser';
import { CLAUDE_NEW_CHAT_URL } from '../course/PromptOutput';
import { buttonClass, inputClass } from '../styles';
import { toast } from '../../store/toast';
import { usePendingImport } from '../../store/importFile';
import { buildReworkPrompt, type ReworkNoteInput } from '../../lib/scriptRework';

/**
 * „Přepracovat do nové podoby“ (okruh ve skriptech): prompt s pravidly psaní a Markdownem poznámek okruhu,
 * kopírování, odkaz na Clauda a vložení odpovědi → Import (poznámky se spárují podle id, původní znění se uloží).
 */
export default function ReworkDialog({
  subjectName,
  topicName,
  notes,
  onClose,
}: {
  subjectName: string;
  topicName: string;
  notes: readonly ReworkNoteInput[];
  onClose: () => void;
}) {
  const prompt = useMemo(() => buildReworkPrompt({ subjectName, topicName, notes }), [subjectName, topicName, notes]);
  const [answer, setAnswer] = useState('');
  const navigate = useNavigate();
  const setPending = usePendingImport((s) => s.setText);

  async function copy() {
    const ok = await copyToClipboard(prompt);
    toast(ok ? 'Prompt s poznámkami okruhu zkopírován do schránky.' : 'Kopírování se nepovedlo – označ text ručně.', ok ? 'success' : 'error');
  }
  function toImport() {
    setPending(answer);
    onClose();
    navigate('/import');
  }

  return (
    <Modal open title={`Přepracovat do nové podoby – ${topicName}`} onClose={onClose} wide>
      <p className="text-sm text-muted">
        Claude přestaví poznámky okruhu ({notes.length}) podle nových pravidel – „V kostce“, tabulky, boxy a místa k zakrytí – a obsah
        nezmění. Po importu se poznámky nahradí podle id; původní znění zůstane uložené (přepínač „Původní znění“ u poznámky) a zvýraznění se
        ukotví znovu podle textu.
      </p>
      <label htmlFor="rework-prompt" className="mt-3 mb-1.5 block text-sm font-semibold">
        Prompt s poznámkami
      </label>
      <textarea
        id="rework-prompt"
        readOnly
        rows={8}
        value={prompt}
        className={`${inputClass} font-mono !text-[13px] leading-relaxed`}
        onFocus={(e) => e.currentTarget.select()}
      />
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
      <label htmlFor="rework-answer" className="mt-5 mb-1.5 block text-sm font-semibold">
        Odpověď od Clauda (JSON)
      </label>
      <textarea
        id="rework-answer"
        rows={4}
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        placeholder="Sem vlož JSON z odpovědi…"
        className={`${inputClass} font-mono !text-[13px]`}
      />
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" className={buttonClass('primary', 'md')} disabled={!answer.trim()} onClick={toImport}>
          Pokračovat na náhled importu
          <ArrowRight size={18} aria-hidden="true" />
        </button>
        <p className="text-sm text-muted">Náhled ukáže, kolik poznámek se změní a kolik zvýraznění nejspíš přestane sedět.</p>
      </div>
    </Modal>
  );
}
