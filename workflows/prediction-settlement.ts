import { sleep } from "workflow"

async function settlePrediction(predictionId: string) {
  "use step"
  const { settleExpiredPrediction } = await import("@/lib/prediction-settlement")
  return settleExpiredPrediction(predictionId)
}

export async function settlePredictionAtExpiry(predictionId: string, expiryTimestamp: string) {
  "use workflow"

  await sleep(new Date(expiryTimestamp))

  let retryDelaySeconds = 10
  while (true) {
    const result = await settlePrediction(predictionId)
    if (result !== "not-due" && result !== "quote-unavailable") return result

    await sleep(`${retryDelaySeconds}s`)
    retryDelaySeconds = Math.min(retryDelaySeconds * 2, 300)
  }
}
