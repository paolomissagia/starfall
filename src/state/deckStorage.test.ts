import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory stand-in for expo-file-system, enough for deckStorage: path -> contents.
const fs = new Map<string, string>();
const dirs = new Set<string>();
const crash = { beforeRename: false };

vi.mock('expo-file-system', () => {
  const join = (parts: (string | { uri: string })[]) => parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    get name() {
      return this.uri.split('/').pop()!;
    }
    get exists() {
      return fs.has(this.uri);
    }
    async text() {
      const t = fs.get(this.uri);
      if (t === undefined) throw new Error('missing');
      return t;
    }
    async write(t: string) {
      fs.set(this.uri, t);
    }
    async move(dest: File, opts: { overwrite?: boolean }) {
      // Like the real implementation: delete the destination first, then rename.
      if (opts.overwrite) fs.delete(dest.uri);
      if (crash.beforeRename) throw new Error('killed');
      fs.set(dest.uri, fs.get(this.uri)!);
      fs.delete(this.uri);
      this.uri = dest.uri;
    }
    delete() {
      fs.delete(this.uri);
    }
  }
  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    get exists() {
      return dirs.has(this.uri);
    }
    create() {
      dirs.add(this.uri);
    }
    list() {
      return [...fs.keys()].filter((k) => k.startsWith(`${this.uri}/`)).map((k) => new File(k));
    }
  }
  return { File, Directory, Paths: { document: { uri: 'doc' } } };
});

const storage = await import('./deckStorage');

beforeEach(() => {
  fs.clear();
  dirs.clear();
  crash.beforeRename = false;
});

describe('native deck storage', () => {
  it('writes, lists and deletes records by id', async () => {
    await storage.writeDeckRecord('abc', '{"a":1}');
    await storage.writeDeckRecord('x y', '{"b":2}');
    const listed = await storage.listDeckRecords();
    expect(listed.ids.sort()).toEqual(['abc', 'x y']);
    expect(listed.texts.sort()).toEqual(['{"a":1}', '{"b":2}']);
    await storage.deleteDeckRecord('abc');
    expect((await storage.listDeckRecords()).ids).toEqual(['x y']);
  });

  it('recovers a save interrupted after the old record was removed', async () => {
    await storage.writeDeckRecord('abc', '"old"');
    crash.beforeRename = true;
    await expect(storage.writeDeckRecord('abc', '"new"')).rejects.toThrow();
    const listed = await storage.listDeckRecords();
    expect(listed.ids).toEqual(['abc']);
    expect(listed.texts).toEqual(['"new"']);
  });

  it('drops a half-written first save instead of reporting an unreadable deck', async () => {
    dirs.add('doc/decks');
    fs.set('doc/decks/new.tmp', '{"v":1,"deck":{"id":"ne');
    const listed = await storage.listDeckRecords();
    expect(listed).toEqual({ texts: [], ids: [], unreadable: 0 });
    expect(fs.has('doc/decks/new.tmp')).toBe(false);
  });

  it('ignores and removes a half-written temp file next to its record', async () => {
    await storage.writeDeckRecord('abc', '"good"');
    fs.set('doc/decks/abc.tmp', 'half-writ');
    const listed = await storage.listDeckRecords();
    expect(listed.texts).toEqual(['"good"']);
    expect(fs.has('doc/decks/abc.tmp')).toBe(false);
  });

  it('prefers a complete temp file over its record: it is the newer save', async () => {
    await storage.writeDeckRecord('abc', '"old"');
    fs.set('doc/decks/abc.tmp', '"newer"');
    const listed = await storage.listDeckRecords();
    expect(listed).toEqual({ texts: ['"newer"'], ids: ['abc'], unreadable: 0 });
    await storage.writeDeckRecord('abc', '"newest"');
    expect((await storage.listDeckRecords()).texts).toEqual(['"newest"']);
    await storage.deleteDeckRecord('abc');
    expect(fs.size).toBe(0);
  });
});
