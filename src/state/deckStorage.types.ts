export interface StoredRecords {
  /** Raw text of every stored deck record that could be read. */
  texts: string[];
  /** Ids of every record that exists, readable or not. Migration must never overwrite these. */
  ids: string[];
  /** Records that exist but couldn't be read. They are left in place. */
  unreadable: number;
}
