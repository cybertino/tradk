import { Markdown } from '@tiptap/markdown';
import { type Editor, EditorContent, useEditor } from '@tiptap/react';
import { StarterKit } from '@tiptap/starter-kit';
import { useEffect, useRef } from 'react';

import { MarkdownToolbar } from './MarkdownToolbar.js';

// Without what Markdown has no way to write
const extensions = [
  StarterKit.configure({ underline: false, link: { openOnClick: false } }),
  Markdown,
];

interface MarkdownEditorProps {
  id: string;
  label: string;
  value: string;
  onChange(value: string): void;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

export default function MarkdownEditor({
  id,
  label,
  value,
  onChange,
  'aria-invalid': invalid,
  'aria-describedby': describedBy,
}: MarkdownEditorProps) {
  // What the editor has, as Markdown: another value comes from outside, e.g. when changes are discarded
  const current = useRef(value);

  const editor = useEditor({
    extensions,
    content: value,
    contentType: 'markdown',
    immediatelyRender: false,

    editorProps: {
      attributes: {
        id,
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': label,
        'aria-invalid': String(invalid),
        ...(describedBy && { 'aria-describedby': describedBy }),
        class: 'markdown min-h-36 px-3 py-2 outline-none',
      },
    },

    onUpdate: ({ editor: changed }) => {
      current.current = markdownOf(changed);
      onChange(current.current);
    },
  });

  useEffect(() => {
    if (editor && value !== current.current) {
      current.current = value;
      editor.commands.setContent(value, {
        contentType: 'markdown',
        emitUpdate: false,
      });
    }
  }, [editor, value]);

  return (
    <div
      data-slot="markdown-input"
      data-invalid={invalid || undefined}
      className="min-h-48 rounded-md border border-input bg-card text-base shadow-xs transition-[color,box-shadow] focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50 data-invalid:border-destructive md:text-sm dark:bg-background"
    >
      {editor && <MarkdownToolbar editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  );
}

/** Without the empty paragraph that the editor keeps at the end, to type in. */
function markdownOf(editor: Editor): string {
  return editor.isEmpty ? '' : editor.getMarkdown().trimEnd();
}
