import { describe, it, expect, beforeEach } from 'vitest';
import { Repository } from '@/src/storage/repository';
import { FakeStorageArea } from '../helpers/fake-storage';
import type { Folder, Snippet, Tag } from '@/src/domain/models';

function makeSnippet(overrides: Partial<Snippet> = {}): Snippet {
  return {
    id: crypto.randomUUID(),
    name: 'Snippet',
    format: 'plain',
    plainText: 'content',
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

function makeFolder(name: string): Folder {
  return {
    id: crypto.randomUUID(),
    name,
    order: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function makeTag(name: string): Tag {
  return {
    id: crypto.randomUUID(),
    name,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

describe('Repository', () => {
  let local: FakeStorageArea;
  let session: FakeStorageArea;
  let repo: Repository;

  beforeEach(async () => {
    local = new FakeStorageArea();
    session = new FakeStorageArea();
    repo = new Repository(local, session);
    await repo.init();
  });

  it('initializes meta and settings', async () => {
    const meta = await repo.getMeta();
    expect(meta.dataRevision).toBe(1);
    const settings = await repo.getSettings();
    expect(settings.enabledGlobally).toBe(true);
  });

  it('persists and lists snippets', async () => {
    const s = makeSnippet({ name: 'Alpha' });
    await repo.putSnippet(s);
    const list = await repo.listSnippets();
    expect(list).toHaveLength(1);
    expect(list[0]!.name).toBe('Alpha');
  });

  it('bumps the revision monotonically', async () => {
    const r1 = await repo.bumpRevision();
    const r2 = await repo.bumpRevision();
    expect(r2).toBe(r1 + 1);
  });

  it('deletes snippets and updates the index', async () => {
    const s = makeSnippet();
    await repo.putSnippet(s);
    await repo.deleteSnippet(s.id);
    expect(await repo.listSnippets()).toHaveLength(0);
  });

  it('moves snippets to unfiled when a folder is deleted', async () => {
    const folder = makeFolder('Work');
    await repo.putFolder(folder);
    const s = makeSnippet({ folderId: folder.id });
    await repo.putSnippet(s);

    await repo.deleteFolder(folder.id);

    expect(await repo.listFolders()).toHaveLength(0);
    const [reloaded] = await repo.listSnippets();
    expect(reloaded!.folderId).toBeUndefined();
  });

  it('removes a tag from snippets when the tag is deleted', async () => {
    const tag = makeTag('urgent');
    await repo.putTag(tag);
    const s = makeSnippet({ tagIds: [tag.id] });
    await repo.putSnippet(s);

    await repo.deleteTag(tag.id);

    const [reloaded] = await repo.listSnippets();
    expect(reloaded!.tagIds).toEqual([]);
  });

  it('rebuilds a stale snippet index from entity keys', async () => {
    const s = makeSnippet();
    await repo.putSnippet(s);
    // Corrupt the index.
    await local.set({ 'index:snippets': [] });
    const list = await repo.listSnippets();
    expect(list).toHaveLength(1);
  });

  it('replaceAll swaps the whole library atomically', async () => {
    await repo.putSnippet(makeSnippet({ name: 'old' }));
    const fresh = makeSnippet({ name: 'new' });
    await repo.replaceAll({ folders: [], tags: [], snippets: [fresh] });
    const list = await repo.listSnippets();
    expect(list).toHaveLength(1);
    expect(list[0]!.name).toBe('new');
  });

  it('resetAll clears data and restores defaults', async () => {
    await repo.putSnippet(makeSnippet());
    await repo.resetAll();
    expect(await repo.listSnippets()).toHaveLength(0);
    expect((await repo.getSettings()).enabledGlobally).toBe(true);
  });

  it('tracks session pauses', async () => {
    await repo.setHostPaused('example.com', true);
    expect(await repo.getPausedHosts()).toContain('example.com');
    await repo.setHostPaused('example.com', false);
    expect(await repo.getPausedHosts()).not.toContain('example.com');
  });

  it('survives a simulated worker restart (data persists in storage)', async () => {
    const s = makeSnippet({ name: 'Persisted' });
    await repo.putSnippet(s);
    // New repository instance over the same storage = worker restart.
    const repo2 = new Repository(local, session);
    await repo2.init();
    const list = await repo2.listSnippets();
    expect(list[0]!.name).toBe('Persisted');
  });
});
