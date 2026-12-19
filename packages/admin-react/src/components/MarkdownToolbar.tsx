import { type Editor, useEditorState } from '@tiptap/react';
import {
  BoldIcon,
  Heading2Icon,
  Heading3Icon,
  ItalicIcon,
  LinkIcon,
  ListIcon,
  ListOrderedIcon,
  QuoteIcon,
} from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useState } from 'react';

import { Button } from '../primitives/Button.js';
import { Input } from '../primitives/Input.js';

interface MarkdownToolbarProps {
  editor: Editor;
}

interface Format {
  label: string;
  icon: ReactNode;
  isActive(editor: Editor): boolean;
  toggle(editor: Editor): void;
}

const FORMATS: Format[] = [
  {
    label: 'Bold',
    icon: <BoldIcon />,
    isActive: (editor) => editor.isActive('bold'),
    toggle: (editor) => editor.chain().focus().toggleBold().run(),
  },
  {
    label: 'Italic',
    icon: <ItalicIcon />,
    isActive: (editor) => editor.isActive('italic'),
    toggle: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    label: 'Heading',
    icon: <Heading2Icon />,
    isActive: (editor) => editor.isActive('heading', { level: 2 }),
    toggle: (editor) =>
      editor.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    label: 'Subheading',
    icon: <Heading3Icon />,
    isActive: (editor) => editor.isActive('heading', { level: 3 }),
    toggle: (editor) =>
      editor.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    label: 'List',
    icon: <ListIcon />,
    isActive: (editor) => editor.isActive('bulletList'),
    toggle: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    label: 'Numbered list',
    icon: <ListOrderedIcon />,
    isActive: (editor) => editor.isActive('orderedList'),
    toggle: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    label: 'Quote',
    icon: <QuoteIcon />,
    isActive: (editor) => editor.isActive('blockquote'),
    toggle: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
];

/** Buttons for what's selected in the editor. A link asks for its address below them. */
export function MarkdownToolbar({ editor }: MarkdownToolbarProps) {
  const [linking, setLinking] = useState(false);
  const { active, href } = useEditorState({
    editor,
    selector: ({ editor: changed }) => ({
      active: FORMATS.map((format) => format.isActive(changed)),
      href: changed.getAttributes('link').href as string | undefined,
    }),
  });

  return (
    <div className="border-b">
      <div
        role="toolbar"
        aria-label="Formatting"
        className="flex flex-wrap gap-0.5 p-1"
      >
        {FORMATS.map((format, i) => (
          <ToolbarButton
            key={format.label}
            label={format.label}
            pressed={active[i]!}
            onPress={() => format.toggle(editor)}
          >
            {format.icon}
          </ToolbarButton>
        ))}

        <ToolbarButton
          label="Link"
          pressed={href !== undefined || linking}
          onPress={() => setLinking(!linking)}
        >
          <LinkIcon />
        </ToolbarButton>
      </div>

      {linking && (
        <LinkForm
          key={href}
          editor={editor}
          href={href}
          onClose={() => setLinking(false)}
        />
      )}
    </div>
  );
}

interface ToolbarButtonProps {
  label: string;
  pressed: boolean;
  onPress(): void;
  children: ReactNode;
}

function ToolbarButton({
  label,
  pressed,
  onPress,
  children,
}: ToolbarButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className="text-muted-foreground aria-pressed:bg-foreground/8 aria-pressed:text-foreground"
      // The text stays selected
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
    >
      {children}
    </Button>
  );
}

interface LinkFormProps extends MarkdownToolbarProps {
  /** Where the selected link goes, if there's one. */
  href: string | undefined;
  onClose(): void;
}

function LinkForm({ editor, href = '', onClose }: LinkFormProps) {
  const [url, setUrl] = useState(href);

  function confirm(): void {
    setLink(editor, url.trim());
    onClose();
  }

  // It's within the page's form, which Enter would submit
  function handleKey(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      confirm();
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      editor.commands.focus();
    }
  }

  return (
    <div className="flex gap-2 border-t p-2">
      <Input
        autoFocus
        aria-label="Link address"
        placeholder="https://…"
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        onKeyDown={handleKey}
      />
      <Button type="button" variant="outline" onClick={confirm}>
        Confirm
      </Button>
    </div>
  );
}

/** No address removes the link. Without selected text, the address is the text too. */
function setLink(editor: Editor, href: string): void {
  const chain = editor.chain().focus().extendMarkRange('link');

  if (href === '') {
    chain.unsetLink().run();
  } else if (editor.state.selection.empty && !editor.isActive('link')) {
    chain
      .insertContent({
        type: 'text',
        text: href,
        marks: [{ type: 'link', attrs: { href } }],
      })
      .run();
  } else {
    chain.setLink({ href }).run();
  }
}
