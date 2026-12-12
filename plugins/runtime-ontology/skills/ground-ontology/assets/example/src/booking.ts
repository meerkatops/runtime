import type { Room } from "./room.ts";

export type BookingStatus = "confirmed" | "canceled";

export interface Booking {
  id: string;
  customerId: string;
  roomId: string;
  startsAt: string;
  endsAt: string;
  nights: number;
  guestCount: number;
  status: BookingStatus;
  canceledAt: string | null;
}

export type BookingResult = { ok: true; value: Booking } | { ok: false; error: string };

const MS_PER_NIGHT = 24 * 60 * 60 * 1000;

export function createBooking(id: string, room: Room, customerId: string, startsAt: string, endsAt: string, guestCount: number): BookingResult {
  if (guestCount > room.capacity) return { ok: false, error: `${room.name} holds ${room.capacity} guests` };
  const nights = Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / MS_PER_NIGHT);
  return { ok: true, value: { id, customerId, roomId: room.id, startsAt, endsAt, nights, guestCount, status: "confirmed", canceledAt: null } };
}

// A canceled booking stays on record so a room's history and a customer's receipts stay whole.
export function cancelBooking(booking: Booking, now: string): BookingResult {
  if (booking.status === "canceled") return { ok: false, error: `booking ${booking.id} is already canceled` };
  return { ok: true, value: { ...booking, status: "canceled", canceledAt: now } };
}

export function showBooking(booking: Booking): string {
  return `${booking.id}: ${booking.status}`;
}
