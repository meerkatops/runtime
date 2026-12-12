export interface Customer {
  id: string;
  name: string;
  email: string;
}

export function registerCustomer(id: string, name: string, email: string): Customer {
  return { id, name, email };
}
