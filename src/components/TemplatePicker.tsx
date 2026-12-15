import { useRef } from 'react';
import { getTemplates } from '../lib/templates';

export function TemplatePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (templateId: string) => void;
}) {
  const templates = getTemplates();
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  function move(index: number, direction: number) {
    const next = (index + direction + templates.length) % templates.length;
    onChange(templates[next].id);
    buttons.current[next]?.focus();
  }

  return (
    <div
      id="template-selector"
      className="template-grid"
      role="radiogroup"
      aria-label="Invitation template"
    >
      {templates.map((template, index) => {
        const selected = template.id === value;
        return (
          <button
            key={template.id}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            className={`template-card${selected ? ' selected' : ''}`}
            onClick={() => onChange(template.id)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                event.preventDefault();
                move(index, 1);
              }
              if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                event.preventDefault();
                move(index, -1);
              }
            }}
          >
            <div className="template-preview">
              <div className="template-colors">
                {template.colors.map((color) => (
                  <span key={color} className="color-dot" style={{ background: color }} />
                ))}
              </div>
            </div>
            <div className="template-info">
              <h4>{template.name}</h4>
              <p>{template.description}</p>
            </div>
            <div className="template-check" aria-hidden="true">
              {selected ? '✓' : ''}
            </div>
          </button>
        );
      })}
    </div>
  );
}
