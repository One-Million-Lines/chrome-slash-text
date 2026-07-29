import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';
import { LibraryView } from '@/entrypoints/sidepanel/components/LibraryView';
import { DEFAULT_FILTERS, type SnippetFilters } from '@/src/ui/search';
import type { Snippet } from '@/src/domain/models';

function snippet(name: string, overrides: Partial<Snippet> = {}): Snippet {
  return {
    id: crypto.randomUUID(),
    name,
    format: 'plain',
    plainText: `${name} content`,
    fields: [],
    tagIds: [],
    favorite: false,
    enabled: true,
    scope: { kind: 'global', domains: [] },
    expansion: { mode: 'launcher_only', caseSensitive: false },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function Harness({ snippets, onOpen = vi.fn(), onCreate = vi.fn() }: { snippets: Snippet[]; onOpen?: () => void; onCreate?: () => void }) {
  const [filters, setFilters] = useState<SnippetFilters>(DEFAULT_FILTERS);
  return (
    <LibraryView
      snippets={snippets}
      folders={[]}
      tags={[]}
      filters={filters}
      onFiltersChange={setFilters}
      onOpen={onOpen}
      onCreate={onCreate}
      onOpenSettings={vi.fn()}
      onOpenData={vi.fn()}
      onOpenSite={vi.fn()}
      pausedActive={false}
    />
  );
}

describe('LibraryView', () => {
  it('lists snippets and filters by search query', () => {
    render(<Harness snippets={[snippet('Apple'), snippet('Banana')]} />);
    expect(screen.getByText('Apple')).toBeInTheDocument();
    expect(screen.getByText('Banana')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search snippets'), { target: { value: 'appl' } });

    expect(screen.getByText('Apple')).toBeInTheDocument();
    expect(screen.queryByText('Banana')).not.toBeInTheDocument();
  });

  it('shows an empty state and triggers create', () => {
    const onCreate = vi.fn();
    render(<Harness snippets={[]} onCreate={onCreate} />);
    const button = screen.getByText('Create your first snippet');
    fireEvent.click(button);
    expect(onCreate).toHaveBeenCalled();
  });

  it('opens a snippet when clicked', () => {
    const onOpen = vi.fn();
    render(<Harness snippets={[snippet('Signature', { shortcut: ';sig' })]} onOpen={onOpen} />);
    fireEvent.click(screen.getByText('Signature'));
    expect(onOpen).toHaveBeenCalled();
  });

  it('filters to favorites only', () => {
    render(<Harness snippets={[snippet('Fav', { favorite: true }), snippet('Plain')]} />);
    fireEvent.click(screen.getByText('favorites'));
    expect(screen.getByText('Fav')).toBeInTheDocument();
    expect(screen.queryByText('Plain')).not.toBeInTheDocument();
  });
});
