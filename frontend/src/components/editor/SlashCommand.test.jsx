import { act, createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import SlashCommandList from './SlashCommandList';
import {
  allowSlashCommand,
  executeSlashCommand,
  getSlashCommandItems,
} from './extensions/SlashCommand';

describe('slash command filtering and trigger safety', () => {
  it('provides all ten requested block types', () => {
    expect(getSlashCommandItems()).toHaveLength(10);
    expect(getSlashCommandItems().map((item) => item.title)).toEqual([
      'Heading',
      'Subheading',
      'Bulleted list',
      'Numbered list',
      'Quote',
      'Code block',
      'Divider',
      'Image',
      'Table',
      'Embed',
    ]);
  });

  it('filters case-insensitively across titles and keywords', () => {
    expect(getSlashCommandItems('BULLET')).toHaveLength(1);
    expect(getSlashCommandItems('BULLET')[0].id).toBe('bullet-list');
    expect(getSlashCommandItems('youtube')[0].id).toBe('embed');
    expect(getSlashCommandItems('sub head')[0]?.id).toBeUndefined();
    expect(getSlashCommandItems('no matching block')).toEqual([]);
  });

  it('only allows a leading slash in a paragraph, not inline text or code blocks', () => {
    const stateFor = (name) => ({
      selection: {
        $from: {
          parent: { type: { name } },
          start: () => 0,
        },
      },
    });

    expect(allowSlashCommand({ state: stateFor('paragraph'), range: { from: 1 } })).toBe(true);
    expect(allowSlashCommand({ state: stateFor('paragraph'), range: { from: 5 } })).toBe(false);
    expect(allowSlashCommand({ state: stateFor('codeBlock'), range: { from: 1 } })).toBe(false);
  });
});

describe('slash command actions', () => {
  it('maps all ten entries to existing editor commands or the shared image/embed handlers', () => {
    const calls = [];
    const chain = new Proxy({}, {
      get(_target, key) {
        if (key === 'focus') return () => chain;
        if (key === 'run') return () => true;
        return (...args) => {
          calls.push([key, ...args]);
          return chain;
        };
      },
    });
    const editor = { chain: vi.fn(() => chain) };
    const onImage = vi.fn();
    const onEmbed = vi.fn();

    for (const item of getSlashCommandItems()) {
      expect(executeSlashCommand(item.id, editor, { onImage, onEmbed })).toBe(true);
    }

    expect(calls).toEqual([
      ['setHeading', { level: 1 }],
      ['setHeading', { level: 2 }],
      ['toggleBulletList'],
      ['toggleOrderedList'],
      ['toggleBlockquote'],
      ['toggleCodeBlock'],
      ['setHorizontalRule'],
      ['insertTable', { rows: 3, cols: 3, withHeaderRow: true }],
    ]);
    expect(onImage).toHaveBeenCalledTimes(1);
    expect(onEmbed).toHaveBeenCalledTimes(1);
  });
});

describe('SlashCommandList keyboard and pointer interaction', () => {
  const items = [
    { id: 'heading', title: 'Heading', description: 'Large section heading' },
    { id: 'subheading', title: 'Subheading', description: 'Smaller section heading' },
    { id: 'quote', title: 'Quote', description: 'Highlight a quotation' },
  ];

  it('moves selection with arrow keys and confirms with Enter', () => {
    const menuRef = createRef();
    const command = vi.fn();
    render(<SlashCommandList ref={menuRef} items={items} command={command} query="" />);

    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');

    act(() => {
      menuRef.current.onKeyDown({
        event: { key: 'ArrowDown', preventDefault: vi.fn() },
      });
    });
    expect(options[1]).toHaveAttribute('aria-selected', 'true');

    act(() => {
      menuRef.current.onKeyDown({
        event: { key: 'ArrowUp', preventDefault: vi.fn() },
      });
    });
    expect(options[0]).toHaveAttribute('aria-selected', 'true');

    act(() => {
      menuRef.current.onKeyDown({
        event: { key: 'Enter', preventDefault: vi.fn() },
      });
    });
    expect(command).toHaveBeenCalledWith(items[0]);
  });

  it('allows touch/click selection and shows an empty state', () => {
    const command = vi.fn();
    const { rerender } = render(
      <SlashCommandList items={items} command={command} query="" />
    );

    fireEvent.click(screen.getByRole('option', { name: /Subheading/ }));
    expect(command).toHaveBeenCalledWith(items[1]);

    rerender(<SlashCommandList items={[]} command={command} query="missing" />);
    expect(screen.getByText('No blocks found')).toBeInTheDocument();
  });
});
