export interface Note {
  id: string;
  title: string;
  pinned: boolean;
}

export function pinNote(note: Note): Note {
  return { ...note, pinned: true };
}

export function renameNote(note: Note, title: string): Note {
  return { ...note, title };
}
