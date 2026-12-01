export const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000;

interface RateLimitState {
  attempts: number;
  lockoutUntil: number | null;
}

export function getRateLimitState(): RateLimitState {
  try {
    const stored = localStorage.getItem("auth_rate_limit");
    if (stored) {
      const parsed = JSON.parse(stored) as Partial<RateLimitState>;
      return {
        attempts: typeof parsed?.attempts === "number" ? parsed.attempts : 0,
        lockoutUntil: typeof parsed?.lockoutUntil === "number" ? parsed.lockoutUntil : null,
      };
    }
  } catch {
    localStorage.removeItem("auth_rate_limit");
  }
  return { attempts: 0, lockoutUntil: null };
}

function setRateLimitState(state: RateLimitState) {
  localStorage.setItem("auth_rate_limit", JSON.stringify(state));
}

export function checkRateLimit(): { allowed: boolean; remainingTime?: number } {
  const state = getRateLimitState();

  if (state.lockoutUntil && Date.now() < state.lockoutUntil) {
    return {
      allowed: false,
      remainingTime: Math.ceil((state.lockoutUntil - Date.now()) / 1000 / 60),
    };
  }

  if (state.lockoutUntil && Date.now() >= state.lockoutUntil) {
    setRateLimitState({ attempts: 0, lockoutUntil: null });
  }

  return { allowed: true };
}

export function recordLoginAttempt(success: boolean) {
  if (success) {
    setRateLimitState({ attempts: 0, lockoutUntil: null });
    return;
  }

  const state = getRateLimitState();
  const newAttempts = state.attempts + 1;

  if (newAttempts >= MAX_LOGIN_ATTEMPTS) {
    setRateLimitState({
      attempts: newAttempts,
      lockoutUntil: Date.now() + LOCKOUT_DURATION,
    });
  } else {
    setRateLimitState({ attempts: newAttempts, lockoutUntil: null });
  }
}
