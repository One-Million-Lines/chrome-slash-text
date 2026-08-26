import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import { useEffect } from 'react';
import { t } from '@/src/utils/i18n';

interface RichEditorProps {
  html: string;
  onChange: (html: string) => void;
  onInsertTokenRef?: (insert: (text: string) => void) => void;
}

const toolbarBtn =
  'inline-flex h-7 min-w-7 items-center justify-center rounded px-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-200 dark:text-neutral-200 dark:hover:bg-neutral-700';

export function RichEditor({ html, onChange, onInsertTokenRef }: RichEditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        horizontalRule: false,
        blockquote: false,
        // Keep bold, italic, strike, code, codeBlock, lists, paragraph, hardBreak.
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        autolink: false,
        protocols: ['http', 'https', 'mailto'],
        HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
      }),
    ],
    content: html || '<p></p>',
    editorProps: {
      attributes: {
        class:
          'prose-sm min-h-[140px] max-w-none rounded-b-lg border border-t-0 border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:outline-none dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100',
        'aria-label': t('richEditorSnippetContent'),
      },
    },
    onUpdate: ({ editor: ed }) => onChange(ed.getHTML()),
  });

  useEffect(() => {
    if (editor && onInsertTokenRef) {
      onInsertTokenRef((text: string) => editor.chain().focus().insertContent(text).run());
    }
  }, [editor, onInsertTokenRef]);

  // Keep external html changes (e.g. loading a different snippet) in sync.
  useEffect(() => {
    if (editor && html !== editor.getHTML()) {
      editor.commands.setContent(html || '<p></p>', { emitUpdate: false });
    }
  }, [html, editor]);

  if (!editor) return null;

  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt(t('richEditorLinkPrompt'), previous ?? 'https://');
    if (url === null) return;
    if (url === '') {
      editor.chain().focus().unsetLink().run();
      return;
    }
    if (!/^(https?:|mailto:)/i.test(url)) {
      window.alert(t('richEditorInvalidLink'));
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  };

  const active = (name: string, attrs?: Record<string, unknown>) =>
    editor.isActive(name, attrs) ? 'bg-neutral-200 dark:bg-neutral-700' : '';

  return (
    <div>
      <div
        className="flex flex-wrap items-center gap-0.5 rounded-t-lg border border-neutral-300 bg-neutral-50 p-1 dark:border-neutral-700 dark:bg-neutral-800"
        role="toolbar"
        aria-label={t('richEditorFormatting')}
      >
        <button type="button" className={`${toolbarBtn} ${active('bold')}`} onClick={() => editor.chain().focus().toggleBold().run()} aria-label={t('richEditorBold')}><b>B</b></button>
        <button type="button" className={`${toolbarBtn} ${active('italic')}`} onClick={() => editor.chain().focus().toggleItalic().run()} aria-label={t('richEditorItalic')}><i>I</i></button>
        <button type="button" className={`${toolbarBtn} ${active('underline')}`} onClick={() => editor.chain().focus().toggleUnderline().run()} aria-label={t('richEditorUnderline')}><u>U</u></button>
        <button type="button" className={`${toolbarBtn} ${active('strike')}`} onClick={() => editor.chain().focus().toggleStrike().run()} aria-label={t('richEditorStrikethrough')}><s>S</s></button>
        <button type="button" className={`${toolbarBtn} ${active('code')}`} onClick={() => editor.chain().focus().toggleCode().run()} aria-label={t('richEditorInlineCode')}>{'</>'}</button>
        <span className="mx-1 h-4 w-px bg-neutral-300 dark:bg-neutral-600" />
        <button type="button" className={`${toolbarBtn} ${active('bulletList')}`} onClick={() => editor.chain().focus().toggleBulletList().run()} aria-label={t('richEditorBulletList')}>{t('richEditorBulletListButton')}</button>
        <button type="button" className={`${toolbarBtn} ${active('orderedList')}`} onClick={() => editor.chain().focus().toggleOrderedList().run()} aria-label={t('richEditorNumberedList')}>{t('richEditorNumberedListButton')}</button>
        <button type="button" className={`${toolbarBtn} ${active('codeBlock')}`} onClick={() => editor.chain().focus().toggleCodeBlock().run()} aria-label={t('richEditorCodeBlock')}>{t('richEditorCodeBlockButton')}</button>
        <button type="button" className={`${toolbarBtn} ${active('link')}`} onClick={setLink} aria-label={t('richEditorLink')}>{t('richEditorLink')}</button>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
