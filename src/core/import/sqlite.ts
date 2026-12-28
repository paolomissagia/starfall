import { strFromU8 } from 'fflate';

import { ImportError } from './unpack';

/**
 * Reads whole tables of an SQLite file, for the collection inside an Anki package. That's all it
 * does: no SQL, no indexes, no writing. A real SQLite would be a native module on phones and
 * WebAssembly on the web, and refuses Anki's tables anyway, as they need a collation of Anki's.
 *
 * Format: https://www.sqlite.org/fileformat2.html
 */

export type Value = number | string | Uint8Array | null;

const damaged = () => new ImportError('The collection in this file is damaged.');

const INTERIOR_INDEX = 0x02;
const INTERIOR_TABLE = 0x05;
const LEAF_INDEX = 0x0a;
const LEAF_TABLE = 0x0d;

export class Sqlite {
  private readonly view: DataView;
  private readonly pageSize: number;
  /** Bytes of a page that hold content. */
  private readonly usable: number;
  private readonly roots = new Map<string, number>();

  constructor(private readonly data: Uint8Array) {
    if (data.length < 100 || strFromU8(data.subarray(0, 15)) !== 'SQLite format 3') throw damaged();
    this.view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const size = this.view.getUint16(16);
    this.pageSize = size === 1 ? 65536 : size;
    this.usable = this.pageSize - data[20];
    if (this.pageSize < 512 || this.usable < 480 || this.view.getUint32(56) > 1) throw damaged();
    for (const [type, name, , root] of this.scan(1)) {
      if (type === 'table' && typeof name === 'string' && typeof root === 'number') this.roots.set(name, root);
    }
  }

  has(table: string): boolean {
    return this.roots.has(table);
  }

  /**
   * Every row of a table, as its columns in the order they were declared. (In a table without a
   * rowid the primary key comes first.) An `integer primary key` column has its value.
   */
  rows(table: string): Value[][] {
    const root = this.roots.get(table);
    if (root === undefined) throw damaged();
    return this.scan(root);
  }

  private scan(root: number): Value[][] {
    const rows: Value[][] = [];
    const seen = new Set<number>();
    try {
      this.walk(root, rows, seen);
    } catch {
      // Out of bounds, or a page that isn't what it should be.
      throw damaged();
    }
    return rows;
  }

  private walk(page: number, rows: Value[][], seen: Set<number>): void {
    // A damaged file could send us in circles.
    if (page < 1 || seen.has(page)) throw damaged();
    seen.add(page);
    const start = (page - 1) * this.pageSize;
    // The first page starts with the file's own header.
    const header = page === 1 ? start + 100 : start;
    const type = this.data[header];
    const interior = type === INTERIOR_INDEX || type === INTERIOR_TABLE;
    if (!interior && type !== LEAF_INDEX && type !== LEAF_TABLE) throw damaged();
    const cells = this.view.getUint16(header + 3);
    const pointers = header + (interior ? 12 : 8);
    for (let i = 0; i < cells; i++) {
      let at = start + this.view.getUint16(pointers + i * 2);
      if (interior) {
        this.walk(this.view.getUint32(at), rows, seen);
        at += 4;
        // In a table these only guide the search. Without a rowid they're rows too.
        if (type === INTERIOR_TABLE) continue;
      }
      let size: number;
      [size, at] = this.varint(at);
      let rowid: number | undefined;
      if (type === LEAF_TABLE) [rowid, at] = this.varint(at);
      const row = this.record(this.payload(at, size, type === LEAF_TABLE));
      // The rowid stands in for an `integer primary key`, always the first column in Anki.
      if (rowid !== undefined && row[0] === null) row[0] = rowid;
      rows.push(row);
    }
    if (interior) this.walk(this.view.getUint32(header + 8), rows, seen);
  }

  /** A cell's content. What doesn't fit on its page goes on in a chain of overflow pages. */
  private payload(at: number, size: number, table: boolean): Uint8Array {
    if (size > this.data.length) throw damaged();
    const most = table ? this.usable - 35 : Math.floor(((this.usable - 12) * 64) / 255) - 23;
    if (size <= most) return this.data.subarray(at, at + size);
    const least = Math.floor(((this.usable - 12) * 32) / 255) - 23;
    const fitted = least + ((size - least) % (this.usable - 4));
    const local = fitted <= most ? fitted : least;

    const out = new Uint8Array(size);
    out.set(this.data.subarray(at, at + local));
    let next = this.view.getUint32(at + local);
    // Always moves forward, so it ends even if the chain is a circle.
    for (let filled = local; filled < size; ) {
      if (next < 1) throw damaged();
      const start = (next - 1) * this.pageSize;
      const part = Math.min(size - filled, this.usable - 4);
      next = this.view.getUint32(start);
      out.set(this.data.subarray(start + 4, start + 4 + part), filled);
      filled += part;
    }
    return out;
  }

  private record(bytes: Uint8Array): Value[] {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let [end, at] = varint(bytes, 0);
    let content = end;
    const row: Value[] = [];
    while (at < end) {
      let type: number;
      [type, at] = varint(bytes, at);
      if (type >= 12) {
        const length = Math.floor((type - 12) / 2);
        const value = bytes.subarray(content, content + length);
        if (value.length < length) throw damaged();
        row.push(type % 2 === 0 ? value : strFromU8(value));
        content += length;
      } else if (type === 0) {
        row.push(null);
      } else if (type === 8 || type === 9) {
        row.push(type - 8);
      } else if (type === 7) {
        row.push(view.getFloat64(content));
        content += 8;
      } else {
        const length = [0, 1, 2, 3, 4, 6, 8][type];
        if (length === undefined) throw damaged();
        // Big-endian and signed. Anki's ids are times in milliseconds, which a number holds exactly.
        let value = view.getInt8(content);
        for (let i = 1; i < length; i++) value = value * 256 + view.getUint8(content + i);
        row.push(value);
        content += length;
      }
    }
    return row;
  }

  private varint(at: number): [number, number] {
    return varint(this.data, at);
  }
}

/** A number of 1 to 9 bytes, and where the next thing starts. */
function varint(bytes: Uint8Array, at: number): [number, number] {
  let value = 0;
  for (let i = 0; i < 8; i++) {
    const byte = bytes[at + i];
    if (byte === undefined) throw damaged();
    value = value * 128 + (byte & 0x7f);
    if (byte < 0x80) return [value, at + i + 1];
  }
  return [value * 256 + bytes[at + 8], at + 9];
}
