// Tuning knobs: every number the game balances on, in one place.
// A shift is 10 rounds; a round is one blend to forge.
export const CONFIG = {
  roundsPerGame: 10,
  roundSeconds: 20,
  lives: 3,
  // Points: a blend's letters are worth 10 each, plus 2 per second left on
  // the ember timer, times a streak multiplier that grows with the forge
  // streak and caps at double.
  pointsPerLetter: 10,
  pointsPerSecondLeft: 2,
  streakStep: 0.25,
  streakCap: 2,
  // Ranks by final score: a perfect shift (10 fast forges, long blends,
  // streak held) lands near 2,400; a careful shift near 1,200.
  ranks: [
    { at: 0, title: 'Apprentice Smith' },
    { at: 600, title: 'Journeyman Smith' },
    { at: 1200, title: 'Master Blendsmith' },
    { at: 1800, title: 'Grand Forge-Master' },
  ],
};
