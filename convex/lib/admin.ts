export function isInitialAdmin(
  clerkId: string,
  allowlist = process.env.ADMIN_CLERK_IDS,
): boolean {
  if (!clerkId || !allowlist) {
    return false;
  }

  return allowlist
    .split(",")
    .some((allowedClerkId) => allowedClerkId.trim() === clerkId);
}
