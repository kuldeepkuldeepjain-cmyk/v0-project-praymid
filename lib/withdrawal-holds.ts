export const ADMIN_REVIEW_HOLD_MESSAGE = "Under Admin review. Please wait for 24h."

const ADMIN_REVIEW_HOLD_EMAILS = new Set(["diwakarchaudhary42@gmail.com"])

export function getAdminReviewWithdrawalHold(email: string | null | undefined) {
  const normalizedEmail = String(email || "").toLowerCase().trim()
  return ADMIN_REVIEW_HOLD_EMAILS.has(normalizedEmail) ? ADMIN_REVIEW_HOLD_MESSAGE : null
}
