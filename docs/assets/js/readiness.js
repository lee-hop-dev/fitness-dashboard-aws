// docs/assets/js/readiness.js
/**
 * Training readiness score calculation and rendering
 * Uses renderRing from charts-new.js
 */

// `wellness.recent` is in date order, oldest first, with one record per day.
// Sleep and HRV count only when there are readings in the last few days. With
// none, the score rests on the parts that do have data, rather than treating
// missing readings as zero or reusing old ones.
export function calculateReadiness(wellness) {
  const tsb = wellness?.latest?.tsb;
  if (tsb == null) return 50; // fallback

  const recent = wellness.recent || [];
  const parts = [];

  // TSB component: 50 + (TSB * 2), clamped 0-100
  parts.push({ weight: 0.5, score: Math.max(0, Math.min(100, 50 + tsb * 2)) });

  // Sleep component: average of the last 3 days against 8 hours
  const sleep = recent.slice(-3).map(d => d.sleep).filter(v => v != null && v > 0);
  if (sleep.length) {
    const avgSleep = sleep.reduce((sum, v) => sum + v, 0) / sleep.length;
    parts.push({ weight: 0.3, score: Math.min(100, (avgSleep / 8) * 100) });
  }

  // HRV component: change across the last 7 days (up = good, down = bad)
  const hrv = recent.slice(-7).map(d => d.hrv).filter(v => v != null && v > 0);
  if (hrv.length >= 2) {
    parts.push({ weight: 0.2, score: 50 + (hrv[hrv.length - 1] - hrv[0]) * 0.5 });
  }

  // Weighted average: TSB 50%, Sleep 30%, HRV 20%, rescaled to what is present
  const totalWeight = parts.reduce((sum, p) => sum + p.weight, 0);
  return Math.round(parts.reduce((sum, p) => sum + p.score * p.weight, 0) / totalWeight);
}

export function getReadinessMessage(score) {
  if (score >= 85) return "Primed for hard efforts";
  if (score >= 70) return "Ready for solid training";
  if (score >= 55) return "Moderate intensity advised";
  if (score >= 40) return "Recovery focus recommended";
  return "Rest day strongly advised";
}

export function getReadinessColor(score) {
  if (score >= 70) return "var(--accent)";
  if (score >= 55) return "var(--accent-2)";
  if (score >= 40) return "var(--accent-3)";
  return "var(--accent-4)";
}
