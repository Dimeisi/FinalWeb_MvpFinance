// =====================================================================
// cache.js — the server remembers answers that are slow to calculate.
//
// The company list adds up ~29,000 investments every time. On a free
// hosted database that takes seconds, so we keep each answer in memory:
//
//   remember(key, load)  → the saved answer for `key`, or runs load() once
//                          and saves what it returns.
//   remember(key, load, true) → calculates again (used by app.js every few
//                          minutes, so the common answers never expire).
//   forgetAll()          → throws every saved answer away. app.js calls it
//                          after any request that changes data (POST, PUT,
//                          DELETE), so a new company, payment or approved
//                          round shows up at once.
//
// Saved answers are also replaced after MAX_AGE, because a round can close
// just by its deadline passing (no request changes anything then).
// =====================================================================

const MAX_AGE = 5 * 60 * 1000;   // five minutes
const saved = new Map();     // key → { time, promise }

// renew = true calculates the answer again even if a saved one is still fresh;
// visitors keep getting the old answer until the new one is ready.
function remember(key, load, renew = false) {
  const entry = saved.get(key);
  const fresh = entry && Date.now() - entry.time < MAX_AGE;
  if (fresh && !renew) return entry.promise;

  const promise = load();
  if (fresh) {
    promise.then(() => saved.set(key, { time: Date.now(), promise }), () => {});
    return promise;
  }
  // Save the promise itself, so ten visitors arriving together share one query
  saved.set(key, { time: Date.now(), promise });
  // A failed query is not remembered: the next visitor tries again
  promise.catch(() => saved.delete(key));
  return promise;
}

function forgetAll() {
  saved.clear();
}

module.exports = { remember, forgetAll };
