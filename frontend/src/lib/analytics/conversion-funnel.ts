// Gap 7: lead -> enrolled -> paid conversion. Lead and User/Payment aren't
// FK-linked, so this is a stage-count funnel (how many at each stage), not
// per-lead tracking. Each stage also reports its share of the top stage.
export type FunnelStageInput = { stage: string; count: number };
export type FunnelStage = FunnelStageInput & { percentOfTop: number };

export function buildConversionFunnel(stages: FunnelStageInput[]): FunnelStage[] {
  const top = stages[0]?.count ?? 0;
  return stages.map((s) => ({
    ...s,
    percentOfTop: top > 0 ? Math.round((s.count / top) * 100) : 0,
  }));
}
