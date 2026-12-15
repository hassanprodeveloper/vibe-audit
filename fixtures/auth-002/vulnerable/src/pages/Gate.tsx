export function check(code: string) {
  return code === import.meta.env.VITE_ADMIN_PASSWORD;
}
