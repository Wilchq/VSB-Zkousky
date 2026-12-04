import { useState, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Plus, RotateCcw, Star, Trash2, X } from 'lucide-react';
import { BackLink } from '../components/BackLink';
import { CardStatusBadge } from '../components/CardStatusBadge';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { buttonClass, cardClass, inputClass, labelClass } from '../components/styles';
import { db } from '../db/db';
import { useCard, useReviewStates, useSubject, useTopic } from '../db/hooks';
import { countRemovedClozeCards, createCard, deleteCard, resetCardProgress, saveClozeGroup, setCardStarred, updateCard } from '../db/repo/content';
import { clozeBack, clozeFront, clozeGapCount } from '../lib/cloze';
import { plural, WORDS } from '../lib/plural';
import { cardStatus } from '../lib/cardStatus';
import { MCQ_MAX_OPTIONS, MCQ_MIN_OPTIONS, parseTags, validateCardContent } from '../lib/cardValidation';
import { formatDay } from '../lib/format';
import { CARD_TYPE_LABELS, type Card, type CardContent, type CardImage, type CardType } from '../lib/model';
import { CardImageField } from '../components/images/CardImageField';
import { ImageTextarea } from '../components/images/ImageTextarea';
import { StoredImage } from '../components/images/StoredImage';
import { subjectColorStyle } from '../lib/palette';
import { confirmDialog } from '../store/dialog';
import { toast } from '../store/toast';

const CARD_TYPES: CardType[] = ['flashcard', 'mcq', 'truefalse', 'open', 'cloze'];

interface FormState {
  type: CardType;
  question: string;
  answer: string;
  options: string[];
  correctIndex: number;
  correctBool: boolean;
  explanation: string;
  tags: string;
  source: string;
  image?: CardImage;
}

/** Předvyplnění nové karty (např. „Udělat kartu“ ze zvýraznění ve skriptech). */
interface Prefill {
  question?: string;
  answer?: string;
  source?: string;
}

/** Citát ze skript jako text karty: buňky tabulky oddělené pomlčkou, bez prázdných řádků navíc. */
function quoteText(text: string): string {
  return text.replace(/\t/g, ' – ').replace(/\n{3,}/g, '\n\n').trim();
}

function initialForm(card?: Card, prefill?: Prefill): FormState {
  return {
    type: card?.type ?? 'flashcard',
    question: card?.question ?? prefill?.question ?? '',
    answer: card && (card.type === 'flashcard' || card.type === 'open') ? card.answer : prefill?.answer ? quoteText(prefill.answer) : '',
    options: card?.type === 'mcq' ? [...card.options] : ['', '', '', ''],
    correctIndex: card?.type === 'mcq' ? card.correctIndex : 0,
    correctBool: card?.type === 'truefalse' ? card.correctBool : true,
    explanation: card?.explanation ?? '',
    tags: card?.tags.join(', ') ?? '',
    source: card?.source ?? prefill?.source ?? '',
    image: card?.image,
  };
}

function toContent(f: FormState, card?: Card): CardContent {
  const common = {
    question: f.question.trim(),
    explanation: f.explanation.trim() || undefined,
    tags: parseTags(f.tags),
    source: f.source.trim() || undefined,
    image: f.image ? { imageId: f.image.imageId, alt: f.image.alt.trim() || 'Obrázek k otázce' } : undefined,
  };
  switch (f.type) {
    case 'flashcard':
    case 'open':
      return { ...common, type: f.type, answer: f.answer.trim() };
    case 'mcq':
      return { ...common, type: 'mcq', options: f.options.map((o) => o.trim()), correctIndex: f.correctIndex };
    case 'truefalse':
      return { ...common, type: 'truefalse', correctBool: f.correctBool };
    case 'cloze':
      return { ...common, type: 'cloze', clozeIndex: card?.type === 'cloze' ? card.clozeIndex : 1 };
  }
}

export default function CardEditorPage() {
  const { subjectId, topicId, cardId } = useParams();
  const isNew = cardId === 'new';
  const subject = useSubject(subjectId);
  const topic = useTopic(topicId);
  const card = useCard(isNew ? undefined : cardId);
  const [params] = useSearchParams();
  // Návrat na místo, odkud se karta zakládá (jen interní cesty aplikace).
  const backParam = params.get('back');
  const back = backParam?.startsWith('/') && !backParam.startsWith('//') ? backParam : null;
  const prefill: Prefill | undefined = isNew
    ? { question: params.get('question') ?? undefined, answer: params.get('answer') ?? undefined, source: params.get('source') ?? undefined }
    : undefined;

  if (subject === undefined || topic === undefined || (!isNew && card === undefined)) return <PageFallback />;
  if (!subject || !topic || (!isNew && !card)) return <EmptyState title="Karta nenalezena" />;

  return (
    <div className="subject-color mx-auto max-w-3xl" style={subjectColorStyle(subject.color)}>
      <CardEditor
        key={cardId}
        back={back ?? `/subjects/${subject.id}/topics/${topic.id}?tab=cards`}
        backLabel={back ? (params.get('backLabel') ?? topic.name) : topic.name}
        topicId={topic.id}
        card={card ?? undefined}
        prefill={prefill}
      />
    </div>
  );
}

function CardEditor({
  back,
  backLabel,
  topicId,
  card,
  prefill,
}: {
  back: string;
  backLabel: string;
  topicId: string;
  card?: Card;
  prefill?: Prefill;
}) {
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(() => initialForm(card, prefill));
  const [errors, setErrors] = useState<string[]>([]);
  const [preview, setPreview] = useState(false);
  const states = useReviewStates(card ? [card.id] : undefined);
  const state = card ? states?.get(card.id) : undefined;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function save(addAnother: boolean) {
    const content = toContent(form, card);
    const problems = validateCardContent(content);
    setErrors(problems);
    if (problems.length > 0) return;
    if (content.type === 'cloze') {
      const removed = card ? await countRemovedClozeCards(db, card, content.question) : 0;
      if (removed > 0) {
        const ok = await confirmDialog({
          title: 'Odebrat mezery?',
          message: `Text má méně mezer než dřív. Karty zrušených mezer (${removed}) se smažou i s postupem učení.`,
          confirmLabel: 'Uložit a smazat',
          danger: true,
        });
        if (!ok) return;
      }
      const r = await saveClozeGroup(db, topicId, card, content, Date.now());
      toast(r.created > 0 && !card ? `Doplňovačka uložena – ${plural(r.created, WORDS.card)}, jedna na každou mezeru.` : 'Doplňovačka byla uložena.', 'success');
    } else if (card) {
      await updateCard(db, card.id, content, Date.now());
      toast('Karta byla uložena.', 'success');
    } else {
      await createCard(db, topicId, content, Date.now());
      toast('Karta byla přidána.', 'success');
    }
    if (addAnother) {
      setForm({ ...initialForm(), type: form.type, tags: form.tags });
      setErrors([]);
      document.getElementById('card-question')?.focus();
    } else {
      navigate(back);
    }
  }

  async function onDelete() {
    if (!card) return;
    const ok = await confirmDialog({
      title: 'Smazat kartu?',
      message: 'Smaže se i postup učení a záznamy odpovědí této karty.',
      confirmLabel: 'Smazat kartu',
      danger: true,
    });
    if (!ok) return;
    await deleteCard(db, card.id);
    toast('Karta byla smazána.', 'success');
    navigate(back);
  }

  async function onReset() {
    if (!card) return;
    const ok = await confirmDialog({
      title: 'Resetovat postup karty?',
      message: 'Karta bude znovu „nová“ a začne se opakovat od začátku. Historie odpovědí ve statistikách zůstane.',
      confirmLabel: 'Resetovat',
      danger: true,
    });
    if (!ok) return;
    await resetCardProgress(db, card.id);
    toast('Postup karty byl resetován.', 'success');
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void save(false);
  }

  const content = toContent(form, card);

  return (
    <form onSubmit={onSubmit} noValidate>
      <BackLink to={back} label={backLabel} />
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{card ? 'Upravit kartu' : 'Nová karta'}</h1>
        {card && (
          <button
            type="button"
            aria-pressed={card.starred}
            aria-label={card.starred ? 'Odebrat hvězdičku' : 'Označit hvězdičkou'}
            title={card.starred ? 'Odebrat hvězdičku' : 'Označit hvězdičkou'}
            className="grid size-11 place-items-center rounded-xl text-muted hover:bg-surface-2"
            onClick={() => void setCardStarred(db, card.id, !card.starred)}
          >
            <Star size={22} className={card.starred ? 'fill-current text-warning' : ''} aria-hidden="true" />
          </button>
        )}
      </div>

      {card && (
        <div className={`${cardClass} mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 p-3 text-sm`}>
          <span className="flex items-center gap-2">
            Stav: <CardStatusBadge status={cardStatus(state)} />
          </span>
          {state && (
            <>
              <span className="text-muted">Další opakování: {formatDay(state.dueDay)}</span>
              <span className="text-muted">Chyby: {state.lapses}</span>
            </>
          )}
          {state && (
            <button type="button" className={buttonClass('ghost', 'sm', 'ml-auto')} onClick={() => void onReset()}>
              <RotateCcw size={16} aria-hidden="true" />
              Resetovat postup karty
            </button>
          )}
        </div>
      )}

      {errors.length > 0 && (
        <div role="alert" className="mb-4 rounded-xl border border-danger p-3 text-sm text-danger">
          <ul className="list-disc pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-5">
        <fieldset>
          <legend className={labelClass}>Typ karty</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {CARD_TYPES.map((t) => (
              <label
                key={t}
                className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-2 text-center text-sm font-medium has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
                  form.type === t ? 'border-accent bg-accent-soft text-accent' : 'border-border bg-surface hover:bg-surface-2'
                }`}
              >
                <input type="radio" name="card-type" className="sr-only" checked={form.type === t} onChange={() => set('type', t)} />
                {CARD_TYPE_LABELS[t]}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="card-question" className={labelClass}>
            {form.type === 'truefalse' ? 'Tvrzení' : form.type === 'cloze' ? 'Text s mezerami' : 'Otázka'}
          </label>
          {form.type === 'cloze' && (
            <p id="cloze-help" className="mb-1.5 text-sm text-muted">
              Mezeru napiš jako <code>{'{{odpověď}}'}</code>, s nápovědou <code>{'{{odpověď::nápověda}}'}</code>. Každá mezera je samostatná karta
              {clozeGapCount(form.question) > 0 && <> – teď {plural(clozeGapCount(form.question), WORDS.card)}</>}.
            </p>
          )}
          <ImageTextarea id="card-question" rows={3} className={inputClass} value={form.question} onValueChange={(v) => set('question', v)} />
        </div>

        <CardImageField value={form.image} onChange={(image) => setForm((f) => ({ ...f, image }))} />

        {(form.type === 'flashcard' || form.type === 'open') && (
          <div>
            <label htmlFor="card-answer" className={labelClass}>
              {form.type === 'open' ? 'Vzorová odpověď' : 'Odpověď'}
            </label>
            <ImageTextarea id="card-answer" rows={3} className={inputClass} value={form.answer} onValueChange={(v) => set('answer', v)} />
          </div>
        )}

        {form.type === 'mcq' && (
          <fieldset>
            <legend className={labelClass}>Možnosti (označ správnou)</legend>
            <div className="space-y-2">
              {form.options.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correct-option"
                    className="size-5 accent-[var(--accent)]"
                    checked={form.correctIndex === i}
                    onChange={() => set('correctIndex', i)}
                    aria-label={`Možnost ${i + 1} je správná`}
                    title="Správná možnost"
                  />
                  <input
                    className={inputClass}
                    value={opt}
                    aria-label={`Možnost ${i + 1}`}
                    onChange={(e) => set('options', form.options.map((o, j) => (j === i ? e.target.value : o)))}
                  />
                  <button
                    type="button"
                    className="grid size-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface-2 disabled:opacity-30"
                    aria-label={`Odebrat možnost ${i + 1}`}
                    title="Odebrat možnost"
                    disabled={form.options.length <= MCQ_MIN_OPTIONS}
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        options: f.options.filter((_, j) => j !== i),
                        correctIndex: f.correctIndex === i ? 0 : f.correctIndex > i ? f.correctIndex - 1 : f.correctIndex,
                      }))
                    }
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            {form.options.length < MCQ_MAX_OPTIONS && (
              <button type="button" className={buttonClass('ghost', 'sm', 'mt-2')} onClick={() => set('options', [...form.options, ''])}>
                <Plus size={16} aria-hidden="true" />
                Přidat možnost
              </button>
            )}
          </fieldset>
        )}

        {form.type === 'truefalse' && (
          <fieldset>
            <legend className={labelClass}>Tvrzení je</legend>
            <div className="grid grid-cols-2 gap-2">
              {[true, false].map((v) => (
                <label
                  key={String(v)}
                  className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border font-semibold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
                    form.correctBool === v ? 'border-accent bg-accent-soft text-accent' : 'border-border bg-surface'
                  }`}
                >
                  <input type="radio" name="correct-bool" className="sr-only" checked={form.correctBool === v} onChange={() => set('correctBool', v)} />
                  {v ? 'Pravda' : 'Nepravda'}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div>
          <label htmlFor="card-explanation" className={labelClass}>
            Vysvětlení <span className="font-normal text-muted">(nepovinné)</span>
          </label>
          <ImageTextarea id="card-explanation" rows={2} className={inputClass} value={form.explanation} onValueChange={(v) => set('explanation', v)} />
        </div>

        <div>
          <label htmlFor="card-source" className={labelClass}>
            Zdroj <span className="font-normal text-muted">(nepovinné, např. „Přednáška 3, str. 12“)</span>
          </label>
          <input id="card-source" className={inputClass} value={form.source} onChange={(e) => set('source', e.target.value)} />
        </div>

        <div>
          <label htmlFor="card-tags" className={labelClass}>
            Štítky <span className="font-normal text-muted">(oddělené čárkou)</span>
          </label>
          <input id="card-tags" className={inputClass} value={form.tags} onChange={(e) => set('tags', e.target.value)} />
        </div>

        <div>
          <button type="button" className={buttonClass('ghost', 'sm')} aria-expanded={preview} onClick={() => setPreview((p) => !p)}>
            {preview ? 'Skrýt náhled' : 'Zobrazit náhled (Markdown a vzorce)'}
          </button>
          {preview && <CardPreview content={content} />}
        </div>
      </div>

      <div className="mt-8 flex flex-wrap justify-between gap-2">
        {card ? (
          <button type="button" className={buttonClass('ghost', 'md', 'text-danger')} onClick={() => void onDelete()}>
            <Trash2 size={18} aria-hidden="true" />
            Smazat
          </button>
        ) : (
          <button type="button" className={buttonClass('secondary')} onClick={() => void save(true)}>
            Uložit a přidat další
          </button>
        )}
        <div className="flex gap-2">
          <button type="button" className={buttonClass('secondary')} onClick={() => navigate(back)}>
            Zrušit
          </button>
          <button type="submit" className={buttonClass('primary')}>
            Uložit
          </button>
        </div>
      </div>
    </form>
  );
}

function CardPreview({ content }: { content: CardContent }) {
  return (
    <div className={`${cardClass} mt-2 space-y-3 p-4`}>
      {content.image && <StoredImage imageId={content.image.imageId} alt={content.image.alt} maxHeight="45vh" className="mx-auto" />}
      {content.type === 'cloze' ? (
        <>
          <Markdown className="text-xl font-semibold">{clozeFront(content.question, content.clozeIndex) || '…'}</Markdown>
          <hr className="border-border" />
          <Markdown className="cloze-back text-xl">{clozeBack(content.question, content.clozeIndex) || '…'}</Markdown>
        </>
      ) : (
        <>
          <Markdown className="text-xl font-semibold">{content.question || '…'}</Markdown>
          <hr className="border-border" />
        </>
      )}
      {(content.type === 'flashcard' || content.type === 'open') && <Markdown>{content.answer || '…'}</Markdown>}
      {content.type === 'mcq' && (
        <ol className="space-y-1">
          {content.options.map((o, i) => (
            <li key={i} className={i === content.correctIndex ? 'font-semibold text-success' : ''}>
              {i + 1}. <Markdown inline>{o || '…'}</Markdown>
              {i === content.correctIndex && ' ✓'}
            </li>
          ))}
        </ol>
      )}
      {content.type === 'truefalse' && <p className="font-semibold">{content.correctBool ? 'Pravda' : 'Nepravda'}</p>}
      {content.explanation && (
        <div className="text-muted">
          <Markdown>{content.explanation}</Markdown>
        </div>
      )}
    </div>
  );
}
