// Совместимая точка входа. Реализация разнесена по профильным модулям.
export { dailyJobs } from './jobs/generation'
export { jobRewardLine, scoutHint } from './jobs/hints'
export { acceptJob, canClaim, claimJob, isScouted, jobProgress, jobState, markScouted } from './jobs/progress'
export { type JobDef, type JobInstance, type JobKind } from './jobs/types'
