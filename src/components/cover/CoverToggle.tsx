import { Eye, EyeOff } from 'lucide-react';
import { useCoverStore } from '../../store/cover';
import { buttonClass } from '../styles';

/** Přepínač režimu zakrytí (klávesa Z). */
export function CoverToggle({ size = 'md', className = '' }: { size?: 'sm' | 'md'; className?: string }) {
  const on = useCoverStore((s) => s.on);
  const toggle = useCoverStore((s) => s.toggle);
  return (
    <button
      type="button"
      aria-pressed={on}
      className={buttonClass(on ? 'primary' : 'secondary', size, `print:hidden ${className}`)}
      onClick={toggle}
      title={on ? 'Zobrazit vše (Z)' : 'Zakrýt klíčová slova a vybavovat si je (Z)'}
      aria-keyshortcuts="z"
    >
      {on ? <Eye size={18} aria-hidden="true" /> : <EyeOff size={18} aria-hidden="true" />}
      {on ? 'Odkrýt vše' : 'Zakrýt'}
    </button>
  );
}
