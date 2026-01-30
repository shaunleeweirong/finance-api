interface Meta {
  total: number;
  limit: number;
  offset: number;
}

export function success<T>(data: T[], meta: Meta) {
  return { data, meta };
}

export function error(message: string, status: number) {
  return { error: { message, status } };
}
