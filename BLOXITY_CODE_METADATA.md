---
game: Steal a Hacker Egg
gameId: steal-a-hacker-egg
gameSlug: steal-a-hacker-egg
multiplayer: true
canDie: false
hasScore: true
leaderboards: [most_strength, most_money]
gameplayAds: false
---

# Boxity integration notes

- **canDie: false.** When a guardian catches a player they are knocked down for about 2 seconds and
  stand up again where they fell; nothing ends. The developer asked for ads only while the game
  loads, so there is no death screen.
- **Ads only while loading.** The game reports the `lobby` screen (banners) while it loads and joins a
  server, then `gameplay`, which is declared with banners off. Popups (Shop, Pet Index, panels) are not
  reported as their own screens, so they never get banners. Ad breaks Boxity starts on its own still
  pause the game (`onBreakStart` / `onBreakEnd`). No rewarded ads.
- **hasScore: true.** Two boards, declared in the client (`src/bloxity/bloxity.js`) and the server
  (`src/game/leaderboardReporter.js`): Most Strength and Most Money (best, compact, all time). The
  server reports them for signed-in players.
- **Saves.** The server keys progress by the verified Boxity account (`legion_<id>`), or for a guest by
  a secret key kept in their browser. The first time a guest signs in to an account with no progress,
  the guest's progress moves into it once.
- **Character.** `BloxityAvatar` draws a look with the platform character kit (`Legion.SDK.character.dress`, outfit key,
  `proportions: 'game'`) when it can; otherwise by hand: the skin texture from `getSkinTextureUrlFor` (pants, shirt,
  face, makeup), the six body parts, hat / hair / mask / back and every slot `getAccessorySlots()` lists. Custom
  characters load their own GLB (`getCharacterFor`), with accessories fitted by `characterAccessoryMatrix` / rig anchors
  and no skin, parts or proportions. The room replicates each player's equipped ids, proportions and outfit key (the
  server puts the verified `user.outfitKey` in at join); looks update live for you and for everyone else.
- **Walks.** `registerFeature('walks')`; a player's bought walk (`getWalkById(walkId)`) plays instead of the game's walk.
- **Signing in mid-game** rejoins the same room by id through its endpoint, so the server saves to the account.
  Guest progress follows into a new account from Boxity's `carriedFrom` guests or this browser's guest key, once.
- **Events.** The server declares knobs (`src/game/events.js`): coinsMultiplier, speedMultiplier, weather,
  lightIntensity, moveSpeed, jumpPower, gravity; polls the live values and sends them to every room ('knobs').
  The economy runs in the client, so the client applies the cash / Speed multipliers to what it earns.
- **Game Store: not used.** Nothing is sold for Gems; every shop item is bought with in-game cash.
