export const PAYOUT_REVIEW_EMAIL = "diwakarchaudhary42@gmail.com"
export const PAYOUT_REVIEW_MESSAGE = "Payout is Under Admin Review"

export function isPayoutUnderAdminReview(email: unknown): boolean {
  return typeof email === "string" && email.trim().toLowerCase() === PAYOUT_REVIEW_EMAIL
}
