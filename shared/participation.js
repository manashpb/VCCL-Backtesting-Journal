export const participationLabels = {taken:'Taken', skipped_uncertain:'Skipped — uncertain', missed:'Missed', skipped_rule_based:'Skipped — rule-based'};
export const isTaken = trade => (trade.participation || 'taken') === 'taken';
