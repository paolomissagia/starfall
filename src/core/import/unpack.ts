import { Inflate, strFromU8 } from 'fflate';
import { Decompress } from 'fzstd';

/**
 * Reads zip archives and zstd data without ever unpacking more than asked for: a small file can
 * claim, or turn out, to hold gigabytes, and a phone has little memory.
 */

/** Something is wrong with the file. The message is shown to the player. */
export class ImportError extends Error {}

const damaged = () => new ImportError('This file is damaged.');
const tooBig = () => new ImportError('This file is too big to import.');

/** How much of the input is unpacked at a time, and so the most that can come out past a limit. */
const CHUNK = 16 * 1024;

class Collector {
  private chunks: Uint8Array[] = [];
  private size = 0;

  constructor(private readonly limit: number) {}

  add = (chunk: Uint8Array): void => {
    this.size += chunk.length;
    if (this.size > this.limit) throw tooBig();
    this.chunks.push(chunk);
  };

  result(): Uint8Array {
    if (this.chunks.length === 1) return this.chunks[0];
    const out = new Uint8Array(this.size);
    let at = 0;
    for (const chunk of this.chunks) {
      out.set(chunk, at);
      at += chunk.length;
    }
    return out;
  }
}

function feed(data: Uint8Array, push: (chunk: Uint8Array, final: boolean) => void): void {
  try {
    for (let at = 0; at === 0 || at < data.length; at += CHUNK) {
      push(data.subarray(at, at + CHUNK), at + CHUNK >= data.length);
    }
  } catch (e) {
    throw e instanceof ImportError ? e : damaged();
  }
}

function inflate(data: Uint8Array, limit: number): Uint8Array {
  const out = new Collector(limit);
  const stream = new Inflate(out.add);
  feed(data, (chunk, final) => stream.push(chunk, final));
  return out.result();
}

export function isZstd(data: Uint8Array): boolean {
  return data[0] === 0x28 && data[1] === 0xb5 && data[2] === 0x2f && data[3] === 0xfd;
}

export function unzstd(data: Uint8Array, limit: number): Uint8Array {
  if (!isZstd(data)) throw damaged();
  if (zstdWindow(data) > Math.max(limit, 8 * 1024 * 1024)) throw tooBig();
  const out = new Collector(limit);
  // It reuses its buffer, so every chunk is copied.
  const stream = new Decompress((chunk) => out.add(chunk.slice()));
  feed(data, (chunk, final) => stream.push(chunk, final));
  return out.result();
}

/** The memory a zstd frame asks for before anything is unpacked (RFC 8878, 3.1.1.1). */
function zstdWindow(data: Uint8Array): number {
  const descriptor = data[4];
  const singleSegment = (descriptor & 0x20) !== 0;
  if (!singleSegment) {
    const base = 2 ** (10 + (data[5] >> 3));
    return base + (base / 8) * (data[5] & 7);
  }
  // Without a window the frame's whole content is one.
  const at = 5 + [0, 1, 2, 4][descriptor & 3];
  const bytes = [1, 2, 4, 8][descriptor >> 6];
  let size = bytes === 2 ? 256 : 0;
  for (let i = 0; i < bytes; i++) size += (data[at + i] ?? 0) * 2 ** (8 * i);
  return size;
}

export function isZip(data: Uint8Array): boolean {
  return data[0] === 0x50 && data[1] === 0x4b && (data[2] === 3 || data[2] === 5);
}

/** A zip archive. Entries are only unpacked when read. */
export class Zip {
  private readonly entries = new Map<string, { method: number; start: number; size: number }>();

  constructor(private readonly data: Uint8Array) {
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    try {
      // The directory is at the end, before a comment of up to 64 KB.
      let end = data.length - 22;
      while (end >= Math.max(0, data.length - 22 - 0xffff) && view.getUint32(end, true) !== 0x06054b50) end--;
      const count = view.getUint16(end + 10, true);
      let at = view.getUint32(end + 16, true);
      if (view.getUint32(end, true) !== 0x06054b50) throw damaged();
      for (let i = 0; i < count; i++) {
        if (view.getUint32(at, true) !== 0x02014b50) throw damaged();
        const nameLength = view.getUint16(at + 28, true);
        this.entries.set(strFromU8(data.subarray(at + 46, at + 46 + nameLength)), {
          method: view.getUint16(at + 10, true),
          size: view.getUint32(at + 20, true),
          start: view.getUint32(at + 42, true),
        });
        at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
      }
    } catch {
      throw damaged();
    }
  }

  has(name: string): boolean {
    return this.entries.has(name);
  }

  read(name: string, limit: number): Uint8Array | undefined {
    const entry = this.entries.get(name);
    if (!entry) return undefined;
    const { method, size } = entry;
    const header = this.data.subarray(entry.start, entry.start + 30);
    if (header.length < 30) throw damaged();
    const start = entry.start + 30 + header[26] + header[27] * 256 + header[28] + header[29] * 256;
    if (start + size > this.data.length) throw damaged();
    const packed = this.data.subarray(start, start + size);
    if (method === 8) return inflate(packed, limit);
    if (method !== 0) throw damaged();
    if (size > limit) throw tooBig();
    return packed;
  }
}
