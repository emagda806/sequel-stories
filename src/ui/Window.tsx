import type { ReactNode } from 'react';
import type { SpriteName } from '../content/types';
import { Sprite } from './Sprite';

interface WindowProps {
  title: ReactNode;
  icon?: SpriteName;
  children: ReactNode;
  className?: string;
  tone?: 'default' | 'accent' | 'danger' | 'success' | 'info';
  actions?: ReactNode;
}

/** Ramka w stylu okna z gier retro: pasek tytułu + schodkowy obrys. */
export function Window({ title, icon, children, className, tone = 'default', actions }: WindowProps) {
  return (
    <section className={`window window-${tone} ${className ?? ''}`}>
      <header className="window-title">
        {icon && <Sprite name={icon} size={24} />}
        <h2>{title}</h2>
        {actions && <div className="window-actions">{actions}</div>}
      </header>
      <div className="window-body">{children}</div>
    </section>
  );
}
