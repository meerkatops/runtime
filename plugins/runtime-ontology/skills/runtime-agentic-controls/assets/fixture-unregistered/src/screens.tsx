export function NoteRow({ id, onPin, onRename }: { id: string; onPin: () => void; onRename: () => void }) {
  return (
    <div>
      <button type="button" data-agentic-control-id="note-rename" data-agentic-control-value={id} onClick={onRename}>Rename</button>
      <button type="button" data-agentic-control-id="note-pin" data-agentic-control-value={id} onClick={onPin}>Pin</button>
    </div>
  );
}
