export interface Room {
  id: string;
  name: string;
  capacity: number;
}

// The rooms the app ships with; a room's floor is part of its name.
export const ROOMS: readonly Room[] = [{ id: "east-2", name: "East, second floor", capacity: 4 }];
