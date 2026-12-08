import { useState, type FormEvent } from 'react';
import { Modal } from '../Modal';
import { buttonClass, inputClass, labelClass } from '../styles';
import type { MapEdgeType, Topic } from '../../lib/model';
import { EDGE_TYPE_HINTS, EDGE_TYPE_LABELS, MAP_EDGE_TYPES } from '../../lib/map/graph';

export interface NodeFormValue {
  title: string;
  description: string;
  topicId: string;
  /** Typ vazby z rodiče (jen nový navazující uzel). */
  edgeType: MapEdgeType;
}

/** Dialog nového nebo upravovaného uzlu. */
export function NodeDialog({
  open,
  title,
  initial,
  topics,
  allowTopic,
  parentTitle,
  onClose,
  onSave,
}: {
  open: boolean;
  title: string;
  initial: NodeFormValue;
  topics: readonly Topic[];
  /** Skupinu lze měnit jen u ručních a importovaných uzlů. */
  allowTopic: boolean;
  /** Nový uzel navazuje na tento uzel. */
  parentTitle?: string;
  onClose: () => void;
  onSave: (value: NodeFormValue) => void;
}) {
  const [value, setValue] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.title.trim()) return;
    onSave(value);
  };
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="map-node-title" className={labelClass}>
            Název
          </label>
          <input id="map-node-title" className={inputClass} value={value.title} maxLength={120} required autoFocus onChange={(e) => setValue({ ...value, title: e.target.value })} />
        </div>
        <div>
          <label htmlFor="map-node-desc" className={labelClass}>
            Krátký popis <span className="font-normal text-muted">(1–2 věty, nepovinné)</span>
          </label>
          <textarea id="map-node-desc" className={inputClass} rows={3} maxLength={400} value={value.description} onChange={(e) => setValue({ ...value, description: e.target.value })} />
        </div>
        {allowTopic && (
          <div>
            <label htmlFor="map-node-topic" className={labelClass}>
              Skupina (okruh)
            </label>
            <select id="map-node-topic" className={inputClass} value={value.topicId} onChange={(e) => setValue({ ...value, topicId: e.target.value })}>
              <option value="">Bez okruhu</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {parentTitle && (
          <div>
            <label htmlFor="map-node-edge" className={labelClass}>
              Vazba z uzlu „{parentTitle}“
            </label>
            <select id="map-node-edge" className={inputClass} value={value.edgeType} onChange={(e) => setValue({ ...value, edgeType: e.target.value as MapEdgeType })}>
              {MAP_EDGE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {EDGE_TYPE_LABELS[t]} – {EDGE_TYPE_HINTS[t]}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass('secondary', 'md')} onClick={onClose}>
            Zrušit
          </button>
          <button type="submit" className={buttonClass('primary', 'md')} disabled={!value.title.trim()}>
            Uložit
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Dialog vazby: typ a krátký popisek (sloveso). */
export function EdgeDialog({
  open,
  fromTitle,
  toTitle,
  initial,
  isNew,
  onClose,
  onSave,
  onDelete,
  withLabel = true,
}: {
  open: boolean;
  withLabel?: boolean;
  fromTitle: string;
  toTitle: string;
  initial: { type: MapEdgeType; label: string };
  isNew: boolean;
  onClose: () => void;
  onSave: (value: { type: MapEdgeType; label: string }) => void;
  onDelete?: () => void;
}) {
  const [type, setType] = useState(initial.type);
  const [label, setLabel] = useState(initial.label);
  return (
    <Modal open={open} title={isNew ? 'Nová vazba' : 'Upravit vazbu'} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ type, label: label.trim() });
        }}
      >
        <p className="text-sm text-muted">
          <strong className="text-text">{fromTitle}</strong> → <strong className="text-text">{toTitle}</strong>
        </p>
        <fieldset>
          <legend className={labelClass}>Typ vazby</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {MAP_EDGE_TYPES.map((t) => (
              <label key={t} className={`flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-sm hover:bg-surface-2 ${t === type ? 'border-accent' : 'border-border'}`}>
                <input type="radio" name="map-edge-type" value={t} checked={t === type} onChange={() => setType(t)} className="mt-0.5 accent-[var(--accent)]" />
                <span>
                  <span className="font-semibold">{EDGE_TYPE_LABELS[t]}</span>
                  <span className="block text-muted">{EDGE_TYPE_HINTS[t]}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {withLabel && (
          <div>
            <label htmlFor="map-edge-label" className={labelClass}>
              Popisek <span className="font-normal text-muted">(krátké sloveso, např. „způsobuje“, nepovinné)</span>
            </label>
            <input id="map-edge-label" className={inputClass} value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} />
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-2">
          {onDelete ? (
            <button type="button" className={buttonClass('ghost', 'md', 'text-danger')} onClick={onDelete}>
              Smazat vazbu
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className={buttonClass('secondary', 'md')} onClick={onClose}>
              Zrušit
            </button>
            <button type="submit" className={buttonClass('primary', 'md')}>
              {isNew ? 'Propojit' : 'Uložit'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
