import { Extension } from '@tiptap/core';
import { createElement } from 'react';
import { PluginKey } from '@tiptap/pm/state';
import { exitSuggestion, Suggestion } from '@tiptap/suggestion';
import { createRoot } from 'react-dom/client';
import tippy from 'tippy.js';
import SlashCommandList from '../SlashCommandList';

export const slashCommandPluginKey = new PluginKey('slashCommand');

const COMMANDS = [
  { id: 'heading', title: 'Heading', description: 'Large section heading', keywords: 'title h1' },
  { id: 'subheading', title: 'Subheading', description: 'Smaller section heading', keywords: 'subtitle h2' },
  { id: 'bullet-list', title: 'Bulleted list', description: 'Create a list without numbering', keywords: 'unordered bullets' },
  { id: 'numbered-list', title: 'Numbered list', description: 'Create an ordered list', keywords: 'ordered numbers' },
  { id: 'quote', title: 'Quote', description: 'Highlight a quotation', keywords: 'blockquote citation' },
  { id: 'code-block', title: 'Code block', description: 'Insert a formatted code block', keywords: 'code programming' },
  { id: 'divider', title: 'Divider', description: 'Separate sections with a horizontal line', keywords: 'horizontal rule separator' },
  { id: 'image', title: 'Image', description: 'Upload and crop an image', keywords: 'photo picture media' },
  { id: 'table', title: 'Table', description: 'Insert a table with a header row', keywords: 'rows columns grid' },
  { id: 'embed', title: 'Embed', description: 'Embed a video or external media', keywords: 'youtube video media' },
];

export function getSlashCommandItems(query = '') {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return COMMANDS;
  return COMMANDS.filter(({ title, description, keywords }) =>
    `${title} ${description} ${keywords}`.toLocaleLowerCase().includes(normalized)
  );
}

/** Only allow a slash at the first position of a normal paragraph. */
export function allowSlashCommand({ state, range }) {
  const { $from } = state.selection;
  return $from.parent.type.name === 'paragraph' && range.from === $from.start() + 1;
}

/** Keep block insertion behaviour in one testable place and reuse the editor's existing commands. */
export function executeSlashCommand(id, editor, handlers = {}) {
  const chain = editor.chain().focus();
  switch (id) {
    case 'heading':
      chain.setHeading({ level: 1 }).run();
      return true;
    case 'subheading':
      chain.setHeading({ level: 2 }).run();
      return true;
    case 'bullet-list':
      chain.toggleBulletList().run();
      return true;
    case 'numbered-list':
      chain.toggleOrderedList().run();
      return true;
    case 'quote':
      chain.toggleBlockquote().run();
      return true;
    case 'code-block':
      chain.toggleCodeBlock().run();
      return true;
    case 'divider':
      chain.setHorizontalRule().run();
      return true;
    case 'image':
      handlers.onImage?.();
      return typeof handlers.onImage === 'function';
    case 'table':
      chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
      return true;
    case 'embed':
      handlers.onEmbed?.();
      return typeof handlers.onEmbed === 'function';
    default:
      return false;
  }
}

export const SlashCommand = Extension.create({
  name: 'slashCommand',

  addOptions() {
    return { suggestion: null };
  },

  addProseMirrorPlugins() {
    const suggestion = this.options.suggestion;
    if (!suggestion) return [];

    return [Suggestion({
      editor: this.editor,
      pluginKey: slashCommandPluginKey,
      char: '/',
      allowSpaces: true,
      startOfLine: true,
      allow: allowSlashCommand,
      items: ({ query }) => getSlashCommandItems(query),
      command: ({ editor, range, props }) => {
        editor.chain().focus().deleteRange(range).run();
        executeSlashCommand(props.id, editor, suggestion);
      },
      render: () => {
        let component;
        let popup;
        let reactRoot;
        let container;

        const renderMenu = (props) => {
          reactRoot?.render(createElement(SlashCommandList, {
            ref: (instance) => { component = instance; },
            items: props.items,
            command: props.command,
            query: props.query,
          }));
          if (popup?.[0] && props.clientRect) {
            popup[0].setProps({ getReferenceClientRect: props.clientRect });
          }
        };

        return {
          onStart: (props) => {
            container = document.createElement('div');
            container.className = 'slash-command-container';
            reactRoot = createRoot(container);
            renderMenu(props);

            if (!props.clientRect) return;
            popup = tippy('body', {
              getReferenceClientRect: props.clientRect,
              appendTo: () => document.body,
              content: container,
              showOnCreate: true,
              interactive: true,
              trigger: 'manual',
              placement: 'bottom-start',
              animation: 'shift-toward-subtle',
              maxWidth: 360,
              hideOnClick: false,
            });
          },

          onUpdate: renderMenu,

          onKeyDown: ({ view, event }) => {
            if (event.key === 'Escape') {
              exitSuggestion(view, slashCommandPluginKey);
              popup?.[0]?.hide();
              return true;
            }
            return component?.onKeyDown({ event }) ?? false;
          },

          onExit: () => {
            popup?.[0]?.destroy();
            popup = null;
            setTimeout(() => reactRoot?.unmount(), 0);
          },
        };
      },
    })];
  },
});

export default SlashCommand;
