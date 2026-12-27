# Completion time review

## Catalog screen, December 27, 2026

Run `node tools/audit-estimates.cjs` for counts, add `--rows` for a JSON Lines review queue, or use `--title "Home Alone"` for a case study. The audit checks the original inputs even when the Library uses a reviewed estimate.

| Flag | Releases | Reason to check |
| --- | ---: | --- |
| Shared across systems | 4,924 | 1,923 distinct HLTB IDs span platforms. 3,230 of these releases use Completionist averages. |
| Reused on one system | 1,355 | Multiple catalog entries on a system use the same ID. Check editions and aliases. |
| Inferred | 11,418 | Based on shorter goals or a group median. |
| Small sample | 4,045 | Fewer than five Completionist reports. |
| Extreme duration | 79 | Under 15 minutes or over 250 hours. |
| Title needs review | 316 | Spelling or edition matching. |

The flags overlap. They identify 17,318 of 18,646 releases for possible review. A flag alone does not establish an error. For example, Blood Bowl on DS and PSP shares a 2,642.02-hour average from three submissions. Check these against version-specific evidence before editing either.

## Review procedure

1. Match system, release, game rules and achievement set. Separate the first ending from the remaining work needed to meet Spin Saga's 100% requirement.
2. Record the playstyle, active time, attempts, outcome and source. Separate assisted or practiced runs. Retain unfinished attempts as lower bounds on individual times. Exclude breaks. Count learning inside attempts once.
3. Prefer a median from comparable first-time players including all retries. With unfinished logs, report the bounds and use a time-to-event median only if censoring assumptions are reasonable and the median is identifiable. Never average incomplete sessions as clears.
4. With sparse data, model minutes spent in early, middle and late failures plus a winning attempt and only the additional mastery work. Test alternative attempt counts. Mark this low confidence. Validate against independent comparable session logs when available, recording both missed estimates and unfinished runs.
5. Store a reviewed value by exact platform and title in quest-loop.js. Preserve the raw data. Use Developer > Game > Estimated hours to 100% for a personal correction. Restore catalog estimate removes that override. An active Quest retains its accrued earnings, sessions and losses. Only future play uses the new thresholds. A settled Quest retains its historical transactions.

## Home Alone on NES

Target a blind first playthrough without guides or exploits. Include failed attempts and learning. Confidence is low.

- The [HLTB snapshot](https://howlongtobeat.com/game/4492) has 2.26 hours and nine submissions. NES, SNES, Genesis and Game Boy all import it. The [versions have different objectives](https://en.wikipedia.org/wiki/Home_Alone_(video_game)). The NES survival timer differs from the SNES valuables objective. Keep the other three unchanged pending review. PS2 uses a different source.
- [RetroAchievements game 1737](https://retroachievements.org/game/1737) shows a 1h 25m median mastery time. Its 11 achievements include surviving 20 minutes, scoring 100,000 points and handling every trap in a run. A win alone can leave objectives outstanding. Comments describe a common exploit and one unsuccessful 3.5-hour glitchless effort reaching 17 minutes. The aggregate mixes unknown routes.
- [Nerd Bacon](https://nerdbacon.com/home-alone-nes/) reports early failures. [Freezenet](https://www.freezenet.ca/review-home-alone-nes/) describes one success and repeated failures with just one to four minutes remaining. Aidyn observed six hours without a win on a GrandPooBear stream. That observation lacks an independently verified active-time log. These accounts support including retries, without establishing their frequency.

| Scenario | Early failures at 5 min | Middle at 10 min | Late at 17 min | Win | Extra achievements | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Faster learning | 6 | 5 | 5 | 20 min | 0 min | 3h 05m |
| Planning estimate | 12 | 10 | 10 | 20 min | 40 min | 6h 30m |
| Slower learning | 18 | 15 | 15 | 20 min | 80 min | 9h 55m |

Attempt counts and cleanup minutes are modeling assumptions. The scenarios test sensitivity, with no statistical confidence interval implied. The middle case budgets 5h 30m of unsuccessful play spread across learning stages, a clear and two more runs of cleanup. It allows multi-hour failures like those reported above. The slower case also accommodates a player still stuck at six hours. No matching cohort has established a population median.

At provisional difficulty 3, the planning estimate gives a 1,608 Gold buyout, 804 Gold mastery payout and rank E. Run `node tests/catalog-audit.cjs` and `node tests/estimates.cjs` to check the model arithmetic, other releases, rank, prior earnings and Redemption.
