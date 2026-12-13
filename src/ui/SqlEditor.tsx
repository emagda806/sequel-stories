import { useEffect, useRef } from 'react';
import { EditorView, keymap, lineNumbers, highlightActiveLine, drawSelection, placeholder as cmPlaceholder } from '@codemirror/view';
import { EditorState, Prec } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { sql, PostgreSQL } from '@codemirror/lang-sql';
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import { HighlightStyle, syntaxHighlighting, bracketMatching } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';
import { SCHEMA } from '../db/schemaInfo';

const sqlSchema = Object.fromEntries(SCHEMA.map((tb) => [tb.name, tb.columns.map((c) => c.name)]));

const theme = EditorView.theme(
  {
    '&': { backgroundColor: 'var(--editor-bg)', color: 'var(--text)', fontSize: '15px' },
    '.cm-content': { fontFamily: 'var(--font-mono)', caretColor: 'var(--accent)', padding: '10px 0' },
    '.cm-gutters': { backgroundColor: 'var(--editor-gutter)', color: 'var(--muted)', border: 'none', fontFamily: 'var(--font-mono)' },
    '.cm-activeLine': { backgroundColor: 'rgba(255,205,75,0.06)' },
    '.cm-activeLineGutter': { backgroundColor: 'rgba(255,205,75,0.10)' },
    '&.cm-focused .cm-cursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(79,179,255,0.30) !important' },
    '.cm-tooltip': { backgroundColor: 'var(--panel)', border: '2px solid var(--ink)', fontFamily: 'var(--font-mono)' },
    '.cm-tooltip-autocomplete ul li[aria-selected]': { backgroundColor: 'var(--accent)', color: 'var(--ink)' },
    '.cm-placeholder': { color: 'var(--muted)' },
    '.cm-scroller': { minHeight: 'var(--editor-min-h, 140px)' },
  },
  { dark: true },
);

const highlight = HighlightStyle.define([
  { tag: t.keyword, color: '#ffcd4b', fontWeight: 'bold' },
  { tag: [t.string, t.special(t.string)], color: '#7ee787' },
  { tag: [t.number, t.bool, t.null], color: '#ff9f43' },
  { tag: t.comment, color: '#8b7fa8', fontStyle: 'italic' },
  { tag: [t.operator, t.punctuation], color: '#c9bfe0' },
  { tag: [t.typeName, t.standard(t.name)], color: '#4fb3ff' },
  { tag: t.name, color: '#f2ead3' },
]);

interface SqlEditorProps {
  value: string;
  onChange: (v: string) => void;
  /** Ctrl/Cmd+Enter */
  onRun?: () => void;
  placeholder?: string;
  minHeight?: number;
  ariaLabel?: string;
}

export function SqlEditor({ value, onChange, onRun, placeholder, minHeight = 140, ariaLabel = 'Edytor SQL' }: SqlEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  onChangeRef.current = onChange;
  onRunRef.current = onRun;

  useEffect(() => {
    if (!host.current) return;
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          history(),
          drawSelection(),
          highlightActiveLine(),
          bracketMatching(),
          closeBrackets(),
          autocompletion(),
          sql({ dialect: PostgreSQL, schema: sqlSchema, upperCaseKeywords: true }),
          syntaxHighlighting(highlight),
          theme,
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
          placeholder ? cmPlaceholder(placeholder) : [],
          Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => { onRunRef.current?.(); return true; } }])),
          keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...completionKeymap, indentWithTab]),
          EditorView.updateListener.of((u) => { if (u.docChanged) onChangeRef.current(u.state.doc.toString()); }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // edytor tworzymy raz; zmiany z zewnątrz synchronizuje efekt niżej
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  return <div className="sql-editor" ref={host} style={{ ['--editor-min-h' as string]: `${minHeight}px` }} />;
}
