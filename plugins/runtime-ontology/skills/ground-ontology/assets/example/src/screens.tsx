export function RoomPage({ onBook }: { onBook: () => void }) {
  return <button type="button" data-agentic-control-id="booking-create" onClick={onBook}>Book this room</button>;
}

export function BookingRow({ onCancel }: { onCancel: () => void }) {
  return <button type="button" data-agentic-control-id="booking-cancel" onClick={onCancel}>Cancel booking</button>;
}

export function SignUpPage({ onRegister }: { onRegister: () => void }) {
  return <button type="submit" data-agentic-control-id="customer-register" onClick={onRegister}>Create account</button>;
}
