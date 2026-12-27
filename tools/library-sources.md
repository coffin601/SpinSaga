# Spin Saga Library data

The checked-in release-data.js works offline. The raw catalog stays in index.html so an older save can still resolve its original platform, title and array index. Only the included games are candidates for Library browsing and new spins. Existing chapter terms stay in the save.

## Release audit

The starting catalog contains 19,194 title and system combinations. 18,646 passed. In the generated games map, the last field records how the release was identified. 18,431 have a direct database match, 214 have a regional or alternate-name match, and Jungle School on DS has separate [ESRB evidence](https://www.esrb.org/ratings/27779/jungle-school/). The excluded map records a reason for each of the other 548 entries. This includes 368 unlicensed entries, 76 aftermarket releases, 87 utilities or promotions, 15 alternate listings and 2 cheat cartridges.

The [Libretro database](https://github.com/libretro/libretro-database/tree/2e90a30e1d9c97d254d4a8cf1a73c0c92a33c6d8) supplies release names, regions and flags from sets including No-Intro, Redump and GameTDB. The build checks the DAT record, including ROM filenames. It excludes tagged unofficial, prototype, test and non-game records, plus reviewed exceptions in the script. Regional releases and playable compilations can remain separate. Unmarked mistakes in the source catalogs can survive this process. A match provides evidence of a release, without certifying publisher licensing.

## Time sources and attribution

The underlying playtime reports come from [HowLongToBeat](https://howlongtobeat.com). Follow a game's link in the Library to review the current data. These are offline averages that can cover several versions. Reports from small samples can be extreme, so the Library displays poll counts below five. There is no claim that an aggregate average measures a specific achievement set.

- [Video Games Playtime Duration Dataset by b4n4n4p0wer](https://www.kaggle.com/datasets/b4n4n4p0wer/how-long-to-beat-video-game-playtime-dataset), version 5, March 29 2026, [MIT](https://opensource.org/license/mit). This supplies 7,209 Completionist times in hours.
- [HowLongToBeat Games Scraper by zaireali](https://www.kaggle.com/datasets/zaireali/howlongtobeat-games-scraper-2162025), version 1, February 2025, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). This supplies aliases and 19 additional times. The derived time dataset is shared under CC BY-SA 4.0. Changes include selecting fields, converting seconds to hours, matching releases, combining records and estimating missing times.

The key is platform|title. Each value holds decimal hours, HLTB game ID or zero, Completionist submission count, snapshot year (26, 25 or 0), time basis, title match type, estimate group and release evidence. Matching requires the system to appear in the HLTB platform list. Ambiguous titles without a unique resolution are skipped. Edition overrides cover selected regional names and bundled releases. A zero ID means no confident HLTB link.

## Gold and estimates

The counts below describe the imported snapshot. See [release reviews](estimate-review.md) for source checks, updated times and personal overrides.

7,228 games have reported Completionist hours. The other 11,418 use separate estimates. 1,462 extrapolate from Main + Extras, 2,287 from Main Story and 7,669 use median completion times. Ratios and medians use groups of at least 12 observations with at least two reports each. The build tries system and genre first, then system, genre and finally the whole catalog. It rounds estimates to quarter hours. Only records marked completionist are sourced 100% times.

QuestLoop.valuation uses the same calculation as a new Quest. Games without a custom difficulty rating use a provisional 3 of 5. All included releases can be drawn on the selected systems. Where a RetroAchievements set exists, mastery requires synced completion of the required achievements. Gold comes from logged sessions and confirmed mastery. Older credits remain in the wallet. The Library never shows the buyout price.

## Updating

Run Python 3.10 or later with a scratch directory outside the project. The source manifest pins the DAT revision. Kaggle download links can change, so use the versions above for an exact rebuild. Put manually downloaded files in the scratch directory as 2026.zip and 2025.zip if needed.

    python tools/build-library.py <external-scratch-directory> --download
    node tests/library.cjs
    node tests/quest-economy.cjs

Omit --download when the scratch directory is populated. Review the inclusion and time-source counts and edition overrides before publishing. Update the release-data.js URL in both index.html and sw.js and bump the service worker cache name for each changed snapshot.
