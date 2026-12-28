import { describe, expect, it } from 'vitest';
import { applyAction, chooseAIAction, createInitialState, type AIDifficulty } from '../index.ts';

function runAiMatch(seed: number, blackDiff: AIDifficulty, whiteDiff: AIDifficulty, boardSize: 11 | 13 | 15 = 13) {
  let state = createInitialState({
    boardSize,
    startingHp: 30,
    seed,
    enableRelics: true,
  });

  let steps = 0;
  const maxSteps = 260;

  while (state.winner === null && steps < maxSteps) {
    const actor = state.pendingDrafts.length > 0 ? state.pendingDrafts[0].player : state.activePlayer;
    const diff = actor === 'black' ? blackDiff : whiteDiff;
    const action = chooseAIAction(state, actor, diff);
    const res = applyAction(state, action);
    if (res.error) {
      throw new Error(`AI produced invalid action on seed=${seed} step=${steps}: ${res.error}`);
    }
    state = res.state;
    steps++;
  }

  return { state, steps };
}

describe('Roguelike Gomoku AI Smoke & Balance Tests', () => {
  it('completes full AI vs AI games cleanly across board sizes without errors or deadlock', () => {
    for (const size of [11, 13, 15] as const) {
      const { state, steps } = runAiMatch(100 + size, 'normal', 'normal', size);
      expect(state.winner).not.toBeNull();
      expect(steps).toBeLessThan(260);
    }
  });

  it('master AI beats easy AI reliably over a sample batch', () => {
    let masterWins = 0;
    const games = 6;
    for (let i = 0; i < games; i++) {
      const masterIsBlack = i % 2 === 0;
      const { state } = runAiMatch(
        500 + i,
        masterIsBlack ? 'master' : 'easy',
        masterIsBlack ? 'easy' : 'master',
        11,
      );
      if ((masterIsBlack && state.winner === 'black') || (!masterIsBlack && state.winner === 'white')) {
        masterWins++;
      }
    }
    expect(masterWins).toBeGreaterThanOrEqual(4);
  });

  it('runs a mirrored normal-vs-normal balance sample with healthy pacing', () => {
    let blackWins = 0;
    let whiteWins = 0;
    let totalTurns = 0;
    const games = 8;

    for (let i = 0; i < games; i++) {
      const { state } = runAiMatch(900 + i, 'normal', 'normal', 13);
      expect(state.winner).not.toBeNull();
      if (state.winner === 'black') blackWins++;
      else whiteWins++;
      totalTurns += state.turn;
    }

    const avgTurns = totalTurns / games;
    // Healthy game pace: neither 5-turn instant wipe nor 200-turn slog
    expect(avgTurns).toBeGreaterThan(15);
    expect(avgTurns).toBeLessThan(160);
    // Both sides should be capable of winning
    expect(blackWins).toBeGreaterThanOrEqual(1);
    expect(whiteWins).toBeGreaterThanOrEqual(1);
  });
});
