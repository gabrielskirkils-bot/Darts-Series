// All UI strings live here.

/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th, 21st. */
function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}

import { roundName, type RoundName } from "@/lib/domain/bracket";
import type { EventFormError, Payment } from "@/lib/domain/events";
import type { PlayerInputError, PlayerSortKey } from "@/lib/domain/players";
import type { SettingsError } from "@/lib/domain/settings";
import type { Format, MatchFormats, StageFormat, StructureError } from "@/lib/domain/structure";
import type { TournamentInputError, TournamentStatus } from "@/lib/domain/tournament";

export const copy = {
  appName: "SAL",
  /** The league's own name (a proper noun, so it stays in Latvian). */
  leagueName: "Superamatieru Līga",
  fullName: "SAL · Superamatieru Līga",
  tagline: "Darts league: ranking, tournaments and live scores",
  crestAlt: "SAL Superamatieru Līga crest",
  matchClock: (time: string) => `Match time ${time}`,

  nav: {
    ranking: "Ranking",
    players: "Players",
    tournaments: "Tournaments",
    settings: "Settings",
    login: "Log in",
    me: "Me",
    logout: "Log out",
    menu: "Menu",
  },

  common: {
    save: "Save",
    saving: "Saving…",
    saved: "Saved",
    cancel: "Cancel",
    edit: "Edit",
    loading: "Loading…",
    loadError: "Couldn't load data. Check the connection and try again.",
    notAllowed: "Only organizers can do this. Log in with an organizer account.",
    genericError: "Something went wrong. Try again.",
  },

  ranking: {
    period: "Period",
    allTime: "All time",
    summary: {
      tournaments: "Tournaments",
      matches: "Matches",
      t180: "180s",
      highestCheckout: "Highest checkout",
      by: (name: string) => `by ${name}`,
    },
    inProgress: (name: string) => `${name} is in progress`,
    openTournament: "Open tournament",
    watchTv: "TV view",
    podium: (name: string) => `Podium · ${name}`,
    columns: {
      pos: "#",
      move: "Movement",
      player: "Player",
      points: "Pts",
      tournaments: "Played",
      wins: "Wins",
      bestFinish: "Best",
      average: "Avg",
      t180: "180s",
      highestCheckout: "High CO",
      elo: "Elo",
      pointsLong: "Points",
      tournamentsLong: "Tournaments played",
      winsLong: "Tournament wins",
      bestFinishLong: "Best finish",
      averageLong: "3-dart average",
      highestCheckoutLong: "Highest checkout",
    },
    movement: {
      new: "NEW",
      up: (n: number) => `Up ${n}`,
      down: (n: number) => `Down ${n}`,
      same: "No change",
    },
    noResults: "No finished tournaments in this period.",
    place: (n: number) => ordinal(n),
  },

  home: {
    title: "Ranking",
    emptyTitle: "No tournaments yet",
    emptyIntro: "Get the league going in three steps:",
    steps: [
      { title: "Add players", body: "Create a profile for everyone who plays." },
      { title: "Create a tournament", body: "Pick the entrants; the structure is suggested for you." },
      { title: "Open a board", body: "Put a phone or tablet at each board and enter scores." },
    ],
    loading: "Loading ranking…",
    loadError: "Couldn't load data. Check the connection and try again.",
    stats: {
      players: "Players",
      tournaments: "Tournaments",
    },
  },

  login: {
    title: "Log in",
    intro:
      "Spectators don't need an account. Players log in to manage their own profile; organizers run the tournaments. We send a link and a code by email.",
    emailLabel: "Email",
    submit: "Send login link",
    sending: "Sending…",
    sentTitle: "Check your email",
    sentBody: (email: string) =>
      `We sent a login email to ${email}. Enter the code from it below, or open its link in this browser.`,
    codeLabel: "Code from the email",
    codeSubmit: "Log in",
    verifying: "Checking…",
    codeInvalid: "That code is wrong or has expired. Check it, or request a new email.",
    codeFormat: "Enter the code from the email (6 to 8 digits).",
    useAnother: "Use a different email",
    invalidEmail: "Enter a valid email address.",
    rateLimited: "Too many login emails. Wait a few minutes and try again.",
    failed: "Couldn't send the login link. Try again.",
    linkExpired: "That login link is invalid or has expired. Request a new one.",
    loggedInAs: (email: string) => `You're logged in as ${email}.`,
    organizer: "You're an organizer and can enter scores and edit data.",
    notOrganizer: "You can manage your own player profile under “Me”. Organizers can make you an organizer too.",
  },

  account: {
    title: "My profile",
    nav: "Me",
    loginNeeded: "Log in first.",
    loginPrompt: "Log in with your email to link your player profile.",
    loggedInAs: (email: string) => `Logged in as ${email}`,
    whoAreYou: "Which player are you?",
    whoHint: "Pick your name. An organizer confirms it, then you can edit your own profile.",
    choose: "Choose a player",
    noneAvailable: "Every player already has an account. Ask an organizer to add you as a player first.",
    request: "This is me",
    requesting: "Sending…",
    pending: (name: string) => `Waiting for an organizer to confirm you as ${name}.`,
    cancelRequest: "Cancel request",
    playerTaken: "That player is already linked to an account, or was archived. Pick another one.",
    alreadyLinked: "This player or account is already linked.",
    viewProfile: "View my public profile",
    edit: "Edit my profile",
    nickname: "Nickname",
    beerLabel: "🍺 Beer tracker",
    beerHint: "Show a beer counter for you on the scoreboard, the Stats tab and the TV. Never counts for points or Elo.",
    photo: "Photo",
    photoHint: "A square picture works best. It's shown on your profile, the player list and the ranking.",
    choosePhoto: "Choose a photo",
    changePhoto: "Change photo",
    removePhoto: "Remove photo",
    uploading: "Uploading…",
    photoFailed: "The photo couldn't be saved. Try another picture.",
    photoUnreadable: "That file isn't a picture we can read. Try a JPG or PNG.",
    myBeers: (tournament: string) => `My beers at ${tournament}`,
    linkedAccount: "Account",
    linked: "A player account is linked to this profile.",
    notLinked: "No account linked yet.",
    unlink: "Unlink account",
    requestsTitle: "Account requests",
    requestLine: (email: string, name: string) => `${email} says they're ${name}`,
    unknownEmail: "Someone",
    approve: "Approve",
    reject: "Reject",
    itsYou: "This is you",
  },

  hub: {
    tabs: {
      overview: "Overview",
      stats: "Stats",
      matches: "Matches",
      settings: "Settings",
      league: "League",
    },
    tabsLabel: "My profile sections",
    requestsBadge: (n: number) => `${n} open ${n === 1 ? "request" : "requests"}`,
    position: (n: number) => `#${n} in the ranking`,
    lastResult: "Last result",
    placeIn: (place: number) => (place === 1 ? "Winner" : `${ordinal(place)} place`),
    pointsEarned: (n: number) => `+${n} pts`,
    rankingTitle: "Ranking",
    movementUp: (n: number) => `▲ ${n}`,
    movementDown: (n: number) => `▼ ${n}`,
    movementSame: "–",
    movementNew: "New",
    movementHint: "Since the league's last tournament",
    headlineTitle: "My best",
    t180s: "180s",
    t180Season: (year: number, n: number) => `${n} in ${year}`,
    highestCheckout: "Highest checkout",
    bestLeg: "Best leg",
    bestLegValue: (darts: number) => `${darts} darts`,
    bestAverage: "Best average",
    atTournament: (name: string) => `at ${name}`,
    formTitle: "Form",
    formLast5: "Last 5 matches",
    formWin: "W",
    formLoss: "L",
    formRecent: "Last 3 tournaments",
    formSeason: (year: number) => `${year} average`,
    rivalTitle: "Rival",
    rivalHint: "The player you've met most",
    bestAgainstTitle: "Favourite opponent",
    record: (won: number, lost: number) => `${won}–${lost}`,
    noResults: "No results yet. Your numbers show up here after your first tournament.",
    linkTitle: "Link your player",
    linkIntro: "Link your account to your player to see your stats here.",
    matchAverage: (avg: string) => `avg ${avg}`,
  },

  join: {
    title: "I'm new — request to join",
    intro: "Not in the player list yet? Send your details and an organizer adds you.",
    fullName: "Full name",
    fullNameHint: "As it should appear in the ranking.",
    nickname: "Nickname",
    phone: "Phone",
    phoneHint: "Only organizers can see it.",
    optional: "optional",
    photo: "Photo",
    send: "Send request",
    sending: "Sending…",
    pending: (name: string) => `Request sent as ${name}. Waiting for an organizer.`,
    cancel: "Cancel request",
    errors: {
      nameLength: "Write your full name (2 to 60 characters).",
      nicknameLength: "Keep the nickname to 30 characters.",
      phoneFormat: "Use digits, spaces, + or - (6 to 20 characters).",
    },
    myPhone: "My phone",
    myPhoneHint: "Only organizers can see it. Leave empty to remove it.",
    playerPhone: "Phone",
    playerPhoneHint: "Only organizers and the player can see it.",
    save: "Save",
    saved: "Saved",
  },

  league: {
    title: "League",
    requestsTitle: "Requests",
    noRequests: "No open requests.",
    joinTitle: "New players",
    joinLine: (email: string) => `Sent by ${email}`,
    nameLabel: "Name in the ranking",
    phone: (phone: string) => `Phone: ${phone}`,
    similar: "Already in the list?",
    linkTo: (name: string) => `Link to ${name}`,
    approve: "Add as new player",
    reject: "Reject",
    rejectConfirm: (name: string) => `Reject the request from ${name}?`,
    nameTaken: "A player with this name already exists. Link to them, or change the name.",
    alreadyLinked: "This person or player is already linked. Refresh the page.",
    openRequests: (n: number) => `${n} account ${n === 1 ? "request" : "requests"} waiting`,
    review: "Review in League",
  },

  players: {
    title: "Players",
    searchLabel: "Search players",
    searchPlaceholder: "Search by name or nickname",
    sortLabel: "Sort by",
    sort: {
      name: "Name",
      elo: "Elo",
      points: "Points",
      tournaments: "Tournaments",
    } satisfies Record<PlayerSortKey, string>,
    showArchived: "Show archived",
    count: (shown: number, total: number) => {
      const noun = total === 1 ? "player" : "players";
      return shown === total ? `${total} ${noun}` : `${shown} of ${total} ${noun}`;
    },
    columns: { player: "Player", elo: "Elo", points: "Points", tournaments: "Played" },
    empty: "No players yet.",
    emptyOrganizer: "No players yet. Add the first one above.",
    noMatches: "No players match your search.",
    allArchived: "All players are archived. Tick “Show archived” to see them.",
    archived: "Archived",
    add: "Add player",
    addTitle: "New player",
    name: "Name",
    nickname: "Nickname",
    optional: "optional",
    added: (name: string) => `Added ${name}.`,
    duplicateWarning: (name: string) => `There's already a player called “${name}”.`,
    duplicateError: "A player with this name already exists.",
    inputErrors: {
      nameRequired: "Enter a name.",
      nameTooLong: "Name is too long (max 60 characters).",
      nicknameTooLong: "Nickname is too long (max 30 characters).",
    } satisfies Record<PlayerInputError, string>,
    editTitle: "Edit player",
    archive: "Archive",
    restore: "Restore",
    archivedNote: "Archived players are hidden from the player list and tournament wizard. Their results stay.",
    delete: "Delete player",
    confirmDelete: "Delete permanently",
    deleteHint: "Only possible for players who never entered a tournament.",
    cannotDelete: "This player has entered a tournament, so they can't be deleted. Archive them instead.",
    notFound: "Player not found.",
    back: "All players",
    stats: { elo: "Elo", points: "Points", tournaments: "Tournaments" },
    profileEmpty: "Stats appear here once this player has finished a tournament.",
  },

  profile: {
    position: "Ranking",
    positionValue: (n: number) => `#${n}`,
    points: "Points",
    elo: "Elo",
    eloChangeHint: "change in their last tournament",
    tiles: {
      average: "3-dart avg",
      first9: "First-9 avg",
      t180: "180s",
      t140: "140+",
      t100: "100+",
      highestCheckout: "Highest checkout",
      checkoutPercent: "Checkout %",
      bestLeg: "Best leg",
      matches: "Matches W–L",
      legs: "Legs W–L",
      wins: "Tournament wins",
      bestFinish: "Best finish",
    },
    winLoss: (won: number, lost: number) => `${won}–${lost}`,
    bestLegValue: (darts: number) => `${darts} darts`,
    eloChart: "Elo over time",
    averageChart: "Average per tournament",
    chartTooFew: "Shown once there are at least two tournaments.",
    chartStart: "Start",
    history: "Tournament history",
    historyColumns: { date: "Date", tournament: "Tournament", place: "Place", points: "Pts", average: "Avg", t180: "180s" },
    recent: "Recent matches",
    headToHead: "Head-to-head",
    h2hColumns: { opponent: "Opponent", record: "W–L" },
    won: "Won",
    lost: "Lost",
    stage: { group: "Groups", ko: "Knockout", third: "Third place" },
    manual: "leg score only",
    none: "Nothing yet.",
  },

  organizers: {
    title: "Organizers",
    intro: "Organizers can create tournaments, score matches and change everything. Add someone by email: they become an organizer the moment they log in with that address.",
    email: "Email",
    add: "Add organizer",
    adding: "Adding…",
    you: "you",
    active: "Active",
    waiting: "Hasn't logged in yet",
    remove: "Remove",
    removeConfirm: (email: string) => `Remove ${email} as organizer? They keep their player profile.`,
    badEmail: "That doesn't look like an email address.",
    notYourself: "You can't remove yourself. Ask another organizer.",
  },

  invites: {
    title: "Invite code",
    intro: "Send this to the player. They log in with their own email, enter the code, and are linked to this profile straight away.",
    create: "Create invite code",
    creating: "Creating…",
    newCode: "New code",
    expires: (date: string) => `Works once, until ${date}.`,
    copyLink: "Copy link",
    copied: "Copied!",
    share: "Share",
    shareText: (name: string, code: string) => `Join SAL darts as ${name}: use invite code ${code}`,
    revoke: "Cancel code",
    unavailable: "Invite codes are for active players without an account.",
    // Join page
    joinTitle: "Join SAL",
    joinAs: (name: string) => `This invite is for ${name}.`,
    joinLogin: "Log in with your own email to accept it. You'll only need to do this once on this phone.",
    accept: (name: string) => `I'm ${name}, link me`,
    accepting: "Linking…",
    invalid: "This invite code doesn't work any more. It may have been used, cancelled or expired. Ask an organizer for a new one.",
    alreadyLinked: "Your account is already linked to a player.",
    haveCode: "Have an invite code?",
    codeLabel: "Invite code",
    codePlaceholder: "SAL-XXXXXX",
    useCode: "Use code",
    badCode: "That code doesn't work. Check it, or ask an organizer for a new one.",
  },

  settings: {
    title: "Settings",
    loginNeeded: "Settings are for organizers. Log in with an organizer account.",
    points: {
      title: "Points table",
      intro: "Each row gives points from that place downwards, until the next row.",
      from: "From place",
      pts: "Points",
      add: "Add row",
      remove: "Remove row",
    },
    elo: {
      title: "Elo",
      k: "Match K-factor",
      placeK: "Placing K-factor",
      start: "Start rating",
      note:
        "Each match moves Elo by up to the match K. When a tournament finishes, every player also 'plays' everyone else by final place (better place wins, shared place draws), worth the placing K in total, so going further always counts. Elo is recalculated from all tournaments whenever one finishes; use “Recalculate results” on a tournament after changing these.",
    },
    formats: {
      title: "Default match formats",
      stage: { group: "Groups", ko: "Knockout", final: "Final" },
      start: "Start score",
      bestOf: "Best of",
    },
    boards: "Default number of boards",
    askDoubles: "Ask “darts at double?” when 50 or less is left",
    saved: "Settings saved.",
    errors: {
      pointsEmpty: "The points table needs at least one row.",
      pointsTooMany: "The points table can have at most 30 rows.",
      placeInvalid: "Places must be whole numbers from 1.",
      placeDuplicate: "Each place can only appear once.",
      ptsInvalid: "Points must be whole numbers from 0.",
      eloKInvalid: "K-factor must be a whole number from 1 to 100.",
      eloPlaceKInvalid: "Placing K-factor must be a whole number from 0 to 200.",
      eloStartInvalid: "Start rating must be a whole number from 100 to 3000.",
      boardsInvalid: "Boards must be 1–8.",
      formatInvalid: "Pick a valid start score and best-of for each stage.",
    } satisfies Record<SettingsError, string>,
  },

  beers: {
    label: "Beers today",
    add: (name: string, count: number) => `Add a beer for ${name} (${count} so far)`,
    remove: (name: string) => `Remove a beer for ${name}`,
    saveError: "The beer count wasn't saved. Try again.",
    title: "Beer tracker",
    topDrinkers: "Today's top drinkers",
    count: (n: number) => `${n} 🍺`,
    toggle: "Beer tracker",
    toggleHint:
      "Shows a 🍺 counter for this player on the scoreboard. Their beer count is public: on the Stats tab and the TV. It never counts for points, Elo or stats.",
    on: "On",
    off: "Off",
  },

  scoring: {
    impossibleScore: "Impossible score",
    cantCheckout: (remaining: number) => `Can't check out from ${remaining}`,
    bust: "Bust",
    dartsUsed: "Darts used this visit?",
    dartsAtDouble: "Darts at double?",
    undo: "Undo last visit",
    undoShort: "Undo",
    confirmResult: "Confirm result",
    confirming: "Confirming…",
    toThrow: "to throw",
    legs: "Legs",
    average: "Avg",
    darts: (n: number) => `${n} ${n === 1 ? "dart" : "darts"}`,
    checkoutHint: "Checkout",
    legInfo: (leg: number, bestOf: number, start: number) => `Leg ${leg} · Best of ${bestOf} · ${start}`,
    scoreLabel: "Visit score",
    enter: "Enter",
    enterScore: (name: string) => `Score for ${name}`,
    backspace: "Delete last digit",
    keypad: "Score keypad",
    quick: "Quick scores",
    history: "This leg",
    noVisits: "No visits in this leg yet.",
    checkoutTitle: (score: number) => `Checkout ${score}`,
    doublesTitle: (score: number) => `${score} scored`,
    bustTitle: (score: number) => `Bust (${score})`,
    bustEntry: (score: number) => `Bust (${score})`,
    quickScores: [26, 41, 45, 60, 81, 85, 100, 140, 180],
    cancel: "Cancel",
    matchWon: (name: string) => `${name} wins`,
    statLine: (avg: string, t180: number, best: number) =>
      `Avg ${avg} · 180s ${t180}${best ? ` · Best checkout ${best}` : ""}`,
    saveFailed: "Couldn't save. The scoreboard reloaded from the server; check the last visit.",
    abandon: "Abandon match",
    confirmAbandon: "Abandon and delete visits",
    abandonWarning: "The match goes back to waiting and every visit entered is deleted.",
    keyboardHint: "Keyboard: digits, Enter, Backspace, Ctrl+Z to undo.",
  },

  tv: {
    pageTitle: (name: string) => `${name} · TV`,
    board: (n: number) => `Board ${n}`,
    free: "Free",
    next: "Next",
    versus: "v",
    lastVisit: "Last",
    average: "Avg",
    legs: "Legs",
    toThrow: "Throwing",
    slides: {
      today: "Today's top 3",
      groups: "Group tables",
      bracket: "Bracket",
      season: "Season highlights",
      ranking: "Overall ranking",
    },
    today: {
      average: "Best average",
      highestCheckout: "Highest checkout",
      bestLeg: "Best leg",
      t180: "Most 180s",
      t26: "Most 26s",
      t41: "Most 41s",
      beers: "Most beers 🍺",
    },
    nobodyYet: "Nobody yet",
    season: {
      heading: (year: number, tournaments: number) =>
        `${year} · ${tournaments} ${tournaments === 1 ? "tournament" : "tournaments"}`,
      leader: "Season leader",
      leaderValue: (points: number) => `${points} pts`,
      gap: (gap: number | null) => (gap === null ? "" : gap === 0 ? "Shared lead" : `${gap} pts clear`),
      eloClimber: "Biggest Elo climber",
      highestCheckout: "Highest checkout",
      bestDayAverage: "Best day average",
      t180: "Most 180s",
      bestLeg: "Best leg",
      podiums: "Most podiums",
      t26: "Mr 26",
      t41: "Mr 41",
      beerChampion: "Beer champion 🍺",
    },
    upNext: "Up next",
    upNextBlocked: "after their current match",
    latest: "Latest results",
    justIn: "Just in",
    noResults: "No results yet.",
    winner: (name: string) => `Winner: ${name}`,
    slideOf: (i: number, n: number) => `${i} of ${n}`,
  },

  board: {
    title: (n: number) => `Board ${n}`,
    loginNeeded: "Board screens are for organizers. Log in with an organizer account.",
    switchLabel: "Switch board",
    tournament: "Tournament page",
    nextMatch: "Next match",
    otherWaiting: "Other waiting matches",
    playHere: "Play here",
    playersBusy: "A player is on another board",
    noneReady: "No match is ready right now. Matches appear here when both players are free.",
    allPlayed: "Every match has been played.",
    tournamentDone: "This tournament is finished.",
    startMethod: "Who throws first?",
    methods: { bull: "Bull-up", coin: "Coin toss" },
    whoStarts: "Who was closest to the bull?",
    tossCoin: "Toss the coin",
    tossing: "Tossing…",
    wonToss: (name: string) => `${name} wins the toss`,
    tossHint: "The winner usually throws first.",
    throwsFirst: (name: string) => `${name} throws first`,
    starting: "Starting…",
    errors: {
      not_found: "Match not found.",
      not_organizer: "Only organizers can do this. Log in with an organizer account.",
      tournament_done: "The tournament is finished.",
      groups_closed: "The group stage is over.",
      match_not_pending: "This match has already started or finished.",
      match_not_ready: "Both players must be known before the match can start.",
      bad_board: "That board doesn't exist in this tournament.",
      bad_starter: "Choose who throws first.",
      board_busy: "Another match is already live on this board.",
      player_busy: "One of the players is playing on another board.",
      match_not_live: "This match isn't live any more.",
      match_unfinished: "The match isn't finished yet.",
      bad_winner: "The winner must be one of the two players.",
      next_match_started: "The next match has already started, so the result can't be confirmed. Undo it there first.",
      not_last: "Only the last visit can be undone.",
    },
  },

  structureErrors: {
    tooFewPlayers: "Select at least 2 players.",
    groupTooSmall: "Each group needs at least 2 players.",
    advanceTooHigh: "Qualifiers per group can't exceed the smallest group.",
    advanceOutOfRange: "Qualifiers per group must be 1–4.",
    knockoutTooSmall: "The knockout needs at least 2 players.",
  } satisfies Record<StructureError, string>,

  roundNames: {
    final: "Final",
    semiFinal: "Semi-final",
    quarterFinal: "Quarter-final",
    last16: "Last 16",
    last32: "Last 32",
    lastN: "Last",
  } satisfies Record<RoundName, string>,

  roundNamesPlural: {
    final: "Final",
    semiFinal: "Semi-finals",
    quarterFinal: "Quarter-finals",
    last16: "Last 16",
    last32: "Last 32",
    lastN: "Last",
  } satisfies Record<RoundName, string>,

  thirdPlace: "Third-place match",

  formatNames: {
    groups_ko: "Groups + knockout",
    ko: "Knockout only",
    rr: "Round robin",
  } satisfies Record<Format, string>,

  tournaments: {
    title: "Tournaments",
    new: "New tournament",
    empty: "No tournaments yet.",
    emptyOrganizer: "No tournaments yet. Create the first one.",
    playerCount: (n: number) => `${n} ${n === 1 ? "player" : "players"}`,
    status: { groups: "Groups", ko: "Knockout", done: "Finished" } satisfies Record<TournamentStatus, string>,
  },

  events: {
    upcoming: "Upcoming",
    new: "New event",
    newTitle: "New event",
    editTitle: "Edit event",
    noneUpcoming: "No events planned yet.",
    loginNeeded: "Creating events is for organizers. Log in with an organizer account.",
    notFound: "Event not found.",
    back: "Tournaments",
    name: "Name",
    defaultName: (n: number) => `Event #${n}`,
    date: "Date",
    time: "Start",
    endTime: "End (optional)",
    place: "Place",
    placePlaceholder: "Bar name, address",
    notes: "Notes (optional)",
    notesPlaceholder: "Entry fee, what to bring, …",
    create: "Create event",
    creating: "Creating…",
    formErrors: {
      name: "Give the event a name.",
      date: "Pick a valid date.",
      time: "Pick a start time.",
      endTime: "The end time isn't valid.",
    } satisfies Record<EventFormError, string>,
    when: (day: string, time: string) => `${day} · ${time}`,
    until: (time: string) => `until ${time}`,
    signUpOpen: "Sign-up open",
    signUpClosed: "Sign-up closed",
    drawMade: "Draw made",
    count: (players: number, guests: number) =>
      `${players} ${players === 1 ? "player" : "players"}` + (guests ? ` + ${guests} ${guests === 1 ? "guest" : "guests"}` : ""),
    // Add to calendar
    addToCalendar: "Add to calendar",
    calendarFile: "Apple / Outlook (.ics)",
    googleCalendar: "Google Calendar",
    // Entrants
    whoIsIn: "Who's in",
    nobodyYet: "Nobody has signed up yet.",
    plusOne: "+1",
    plusOneLabel: (name: string) => `${name} brings a guest`,
    // Player sign-up
    joinTitle: "Are you playing?",
    imIn: "I'm in",
    joining: "Signing up…",
    youreIn: "You're in!",
    youreInHint: "See you there. Pay the organizer on the day.",
    payWith: "I'll pay with",
    payments: { cash: "Cash", card: "Card" } satisfies Record<Payment, string>,
    bringingGuest: "I'm bringing a +1",
    bringingGuestHint: "A friend who comes along (not playing).",
    saveChanges: "Save changes",
    withdraw: "I can't make it",
    withdrawing: "Removing…",
    paidBadge: "Paid",
    unpaidBadge: "Not paid yet",
    loginToJoin: "Log in to sign up.",
    linkToJoin: "Link your player profile under “Me” to sign up yourself, or ask an organizer to add you.",
    closedHint: "Sign-up is closed. Ask an organizer if you still want to play.",
    closedError: "Sign-up is closed for this event.",
    paidError: "You're already marked as paid. Ask an organizer to take you off the list.",
    notLinked: "Your account isn't linked to a player yet. Do that under “Me”.",
    // Organizer
    manage: "Sign-up list",
    summary: {
      players: "Players",
      guests: "Guests",
      people: "People",
      cash: "Cash",
      card: "Card",
      paid: "Paid",
      unpaid: "To pay",
    },
    paidToggle: (name: string) => `${name} has paid`,
    paymentFor: (name: string) => `Payment for ${name}`,
    guestFor: (name: string) => `${name} brings a +1`,
    remove: "Remove",
    removeConfirm: (name: string) => `Take ${name} off the list?`,
    addPlayer: "Add a player",
    choosePlayer: "Choose a player",
    add: "Add",
    everyoneIn: "Every active player is on the list.",
    openSignUp: "Open sign-up",
    closeSignUp: "Close sign-up",
    createDraw: "Create the draw",
    createDrawHint: "Starts a new tournament with everyone on the list selected.",
    openTournament: "Open the tournament",
    edit: "Edit",
    delete: "Delete event",
    deleteConfirm: "Delete this event and its sign-up list? A tournament already made from it stays.",
    nextEvent: "Next event",
    seeEvent: "Details",
    signUp: "Sign up",
  },

  push: {
    // Notifications
    startingTitle: (board: number) => `You're on Board ${board}`,
    startingBody: (opponent: string) => (opponent ? `Your match vs ${opponent} is starting.` : "Your match is starting."),
    upNextTitle: (board: number) => `You're up next on Board ${board}`,
    upNextBody: (opponent: string) =>
      `${opponent ? `vs ${opponent}. ` : ""}The match before yours is under way. Get warmed up.`,
    resultsTitle: (tournament: string) => `Results are in: ${tournament}`,
    resultsBody: (place: number, points: number) => `You finished ${ordinal(place)} · +${points} points`,
    reminderTitle: (event: string) => `Tomorrow: ${event}`,
    reminderBody: (when: string, place: string | null) => (place ? `${when} · ${place}` : when) + ". See you there!",
    testTitle: "Notifications are on",
    testBody: "This is how SAL will tell you about your matches.",
    // /me
    title: "Notifications",
    hint: "Get told when you're up next, when your match starts, when results are in, and the day before an event you signed up for.",
    turnOn: "Turn on notifications",
    turningOn: "Turning on…",
    on: "On for this device.",
    turnOff: "Turn off",
    sendTest: "Send a test",
    testSent: "Sent. It should arrive in a few seconds.",
    testFailed: "Couldn't send. Turn notifications off and on again.",
    denied: "Notifications are blocked for this site. Allow them in your browser or phone settings, then reload.",
    unsupported: "This browser can't show notifications.",
    notConfigured: "Notifications aren't set up on the server yet.",
    iosInstall: "On iPhone and iPad, add SAL to your Home Screen first: tap Share, then “Add to Home Screen”. Open SAL from there and turn notifications on.",
    linkFirst: "Link your player profile first. Notifications are about your own matches.",
    saveFailed: "Couldn't turn notifications on. Try again.",
    install: "Install the app",
    installHint: "Put SAL on your home screen like an app.",
    installed: "SAL is installed on this device.",
  },

  wizard: {
    title: "New tournament",
    loginNeeded: "Creating tournaments is for organizers. Log in with an organizer account.",
    defaultName: (n: number) => `Event #${n}`,
    sections: {
      details: "Name and date",
      players: "Players",
      structure: "Structure",
      formats: "Match format",
      boards: "Boards",
      preview: "Preview",
    },
    name: "Name",
    date: "Date",
    search: "Search players",
    searchPlaceholder: "Search by name or nickname",
    selected: (n: number) => `${n} selected`,
    selectShown: "Select shown",
    clear: "Clear",
    noPlayers: "No active players yet. Add the first one below.",
    noMatches: "No players match your search.",
    quickAdd: "Add new player",
    format: "Format",
    groups: "Groups",
    advance: "Qualifiers per group",
    thirdPlace: "Third-place match",
    seeding: "Seeding",
    seedingOptions: { elo: "By Elo (snake)", random: "Random" },
    suggest: "Suggest automatically",
    suggestedNote: "Suggested for the number of players and updated as you pick them, until you change a setting.",
    manualNote: "You changed the structure, so it no longer follows the player count.",
    decrease: (what: string) => `Fewer ${what.toLowerCase()}`,
    increase: (what: string) => `More ${what.toLowerCase()}`,
    boards: "Number of boards",
    roundRobinNote: "Everyone plays everyone; places follow the table.",
    stageRr: "Matches",
    preview: {
      groups: (sizes: number[]) =>
        sizes.length === 1 ? `1 group of ${sizes[0]}` : `${sizes.length} groups: ${sizes.join(", ")}`,
      roundRobin: (n: number) => `Round robin, ${n} players`,
      bracket: (label: string, byes: number) => (byes ? `${label}, ${byes} ${byes === 1 ? "bye" : "byes"}` : label),
      thirdPlace: "plus a third-place match",
      matches: (n: number) => `${n} ${n === 1 ? "match" : "matches"}`,
      duration: "Estimated duration",
      split: (groups: string, knockout: string) => `Groups ${groups} · Knockout ${knockout}`,
      selectPlayers: "Select at least 2 players to see the preview.",
    },
    submit: "Create tournament",
    creating: "Creating…",
    inputErrors: {
      nameRequired: "Enter a name.",
      nameTooLong: "Name is too long (max 80 characters).",
      dateInvalid: "Pick a valid date.",
      duplicatePlayers: "A player is selected twice.",
      boardsInvalid: "Boards must be 1–8.",
      formatInvalid: "Pick a valid start score and best-of for each stage.",
      tooFewPlayers: "Select at least 2 players.",
      groupTooSmall: "Each group needs at least 2 players.",
      advanceTooHigh: "Qualifiers per group can't exceed the smallest group.",
      advanceOutOfRange: "Qualifiers per group must be 1–4.",
      knockoutTooSmall: "The knockout needs at least 2 players.",
    } satisfies Record<TournamentInputError, string>,
    invalidInput: "Some tournament details are invalid. Reload the page and try again.",
    playersChanged: "Some selected players were archived or removed. Reload the page and try again.",
  },

  matchDetail: {
    back: (tournament: string) => `Back to ${tournament}`,
    details: "Match details",
    duration: "Match time",
    format: "Format",
    played: "Played",
    summary: "Match stats",
    stat: { average: "3-dart average", t180: "180s", highestCheckout: "Highest checkout", doubles: "Doubles hit" },
    doubles: (hit: number, thrown: number) => (thrown ? `${hit} / ${thrown}` : "–"),
    legs: "Legs",
    leg: (n: number) => `Leg ${n}`,
    legStarted: (name: string) => `${name} threw first`,
    legWon: (name: string, darts: number, checkout: number | null) =>
      `${name} won in ${darts} darts${checkout ? ` · checkout ${checkout}` : ""}`,
    legOpen: "In play",
    columns: { round: "#", scored: "Scored", left: "Left" },
    bust: "bust",
    checkout: "checkout",
    manual: "This result was entered by hand, so there are no visit-by-visit scores.",
    notStarted: "This match hasn't started yet.",
    noVisits: "No visits recorded yet.",
  },

  tournament: {
    back: "All tournaments",
    progress: (done: number, total: number) => `${done} / ${total} matches`,
    progressLabel: "Progress",
    boards: "Boards",
    board: (n: number) => `Board ${n}`,
    tv: "TV view",
    startKnockout: "Start knockout",
    startKnockoutHint: "All group matches are done. The bracket is drawn from the final tables.",
    redraw: "Redraw groups",
    redrawHint: "Possible until the first group match starts.",
    redrawElo: "Redraw by Elo",
    redrawRandom: "Redraw randomly",
    delete: "Delete tournament",
    confirmDelete: "Delete permanently",
    deleteWarning: "This removes the tournament with all its matches and scores. It can't be undone.",
    working: "Working…",
    tabs: { groups: "Groups", bracket: "Bracket", matches: "Matches", stats: "Stats", results: "Results" },
    tabsLabel: "Tournament sections",
    groupName: (i: number) => `Group ${String.fromCharCode(65 + i)}`,
    table: {
      pos: "#",
      player: "Player",
      played: "P",
      wins: "W",
      losses: "L",
      legs: "Legs",
      diff: "+/−",
      playedLong: "Played",
      winsLong: "Won",
      lossesLong: "Lost",
      diffLong: "Leg difference",
    },
    qualifies: "Qualifies",
    qualifyLegend: (n: number) => `Top ${n} of each group go through to the knockout.`,
    groupMatches: "Matches",
    roundShort: (n: number) => `R${n}`,
    bracketPending: "The bracket is drawn when all group matches are done and the knockout starts.",
    lists: { live: "Live", waiting: "Waiting", finished: "Finished" },
    noLive: "No match is being played.",
    noWaiting: "No matches waiting.",
    noFinished: "No finished matches yet.",
    groupRound: (group: string, round: number) => `${group} · Round ${round}`,
    tbd: "TBD",
    bye: "Bye",
    manual: "Entered manually",
    winner: "winner",
    standings: "Table",
    onBoard: (n: number) => `Board ${n}`,
    bestOf: (start: number, bestOf: number) => `${start} · Best of ${bestOf}`,
    enterResult: "Enter result",
    editResult: "Edit result",
    legsFor: (name: string) => `Legs won by ${name}`,
    saveResult: "Save result",
    resultHint: (bestOf: number) => `Legs only, first to ${Math.ceil(bestOf / 2)}. No visit stats are recorded.`,
    unknownPlayer: "Unknown player",
    errors: {
      not_found: "Tournament not found.",
      not_organizer: "Only organizers can do this. Log in with an organizer account.",
      groups_started: "A group match has already started, so groups can't be redrawn.",
      groups_closed: "The group stage is over.",
      knockout_not_allowed: "The knockout can't be started for this tournament.",
      groups_unfinished: "Finish every group match before starting the knockout.",
      knockout_exists: "The knockout has already started.",
      is_bye: "A bye has no result to enter.",
      match_live: "This match is being played on a board right now.",
      has_visits: "This match was scored visit by visit, so its leg score can't be edited here.",
      bad_winner: "The winner must be one of the two players.",
      tournament_done: "The tournament is finished.",
      next_match_started: "The next match has already started, so this winner can't change.",
      nextMatchStarted: "The next match has already started, so this winner can't change.",
      invalidScore: "Enter a finished score: one player must reach the winning number of legs.",
      notEditable: "This match's result can't be entered here.",
      alreadyFinished: "The tournament is already finished.",
      already_finished: "The tournament is already finished.",
      matchesUnfinished: "Finish every match first, including live ones.",
      matches_unfinished: "Finish every match first, including live ones.",
      knockoutMissing: "Start the knockout and finish it first.",
      knockout_missing: "Start the knockout and finish it first.",
      not_finished: "Only a finished tournament can be recalculated.",
      results_incomplete: "Not every player could be placed. Check that all matches have a winner.",
    },
    finish: "Finish tournament",
    finishHint: "Every match is done. Finishing freezes places and points and recalculates Elo.",
    recalculate: "Recalculate results",
    recalculateHint:
      "Re-freezes places and points with the current points table and recalculates Elo. Use it after changing settings.",
    recalculated: "Results recalculated.",
    deleteFinishedWarning:
      "This removes the tournament with all its matches, scores and results, and recalculates Elo without it. It can't be undone.",
    statsEmpty: "Stats appear once matches are scored visit by visit on a board.",
    leaders: "Leaders",
    leaderLabels: {
      average: "Best average",
      t180: "Most 180s",
      highestCheckout: "Highest checkout",
      bestLeg: "Best leg",
    },
    statsColumns: {
      player: "Player",
      average: "Avg",
      first9: "First 9",
      t180: "180",
      t140: "140+",
      t100: "100+",
      highestCheckout: "High CO",
      checkoutPercent: "CO %",
      bestLeg: "Best leg",
      averageLong: "3-dart average",
      first9Long: "First-9 average",
      highestCheckoutLong: "Highest checkout",
      checkoutPercentLong: "Checkout percentage",
      bestLegLong: "Fewest darts in a won leg",
    },
    resultsPending: "Places and points appear here once the tournament is finished.",
    resultsColumns: { place: "Place", player: "Player", points: "Points", elo: "Elo" },
    dartsCount: (n: number) => `${n} darts`,
  },

  notFound: {
    title: "Not found",
    body: "This page doesn't exist, or it was removed.",
    home: "Back to the ranking",
  },
} as const;

/** "Final", "Semi-final", … "Last 64". */
export function roundLabel(round: { name: RoundName; size: number }): string {
  return round.name === "lastN" ? `${copy.roundNames.lastN} ${round.size}` : copy.roundNames[round.name];
}

/** "Quarter-finals", "Semi-finals", "Final", "Last 64". */
export function roundLabelPlural(round: { name: RoundName; size: number }): string {
  return round.name === "lastN" ? `${copy.roundNamesPlural.lastN} ${round.size}` : copy.roundNamesPlural[round.name];
}

function stageText(f: StageFormat): string {
  return `${f.start} bo${f.bestOf}`;
}

/**
 * "4 groups · top 2 · Quarter-finals · Groups 301 bo3 · Knockout 501 bo5 · Final 501 bo7".
 * `firstRound` is the first knockout round (null without a knockout).
 */
export function formatSummary(t: {
  format: Format;
  groupCount: number;
  advance: number;
  rounds: number;
  firstRound: { name: RoundName; size: number } | null;
  fmt: MatchFormats;
}): string {
  const parts: string[] = [];
  if (t.format === "rr") {
    parts.push(copy.formatNames.rr, `${copy.wizard.stageRr} ${stageText(t.fmt.group)}`);
    return parts.join(" · ");
  }
  if (t.format === "groups_ko") {
    parts.push(t.groupCount === 1 ? "1 group" : `${t.groupCount} groups`, `top ${t.advance}`);
  }
  if (t.firstRound) parts.push(roundLabelPlural(t.firstRound));
  if (t.format === "groups_ko") parts.push(`${copy.settings.formats.stage.group} ${stageText(t.fmt.group)}`);
  if (t.rounds >= 2) parts.push(`${copy.settings.formats.stage.ko} ${stageText(t.fmt.ko)}`);
  if (t.rounds >= 1) parts.push(`${copy.settings.formats.stage.final} ${stageText(t.fmt.final)}`);
  return parts.join(" · ");
}

/** "Group B · Round 2", "Quarter-final", "Third-place match". */
export function matchLabel(
  m: { stage: "group" | "ko" | "third"; groupIndex: number | null; round: number },
  rounds: number,
): string {
  if (m.stage === "group") return copy.tournament.groupRound(copy.tournament.groupName(m.groupIndex ?? 0), m.round);
  if (m.stage === "third") return copy.thirdPlace;
  return roundLabel(roundName(m.round, rounds));
}

/** 3-dart average for display: one decimal, "–" without darts. */
export function formatAverage(avg: number | null): string {
  return avg === null ? "–" : avg.toFixed(1);
}

/** Elo change for display: "+16", "−4", "0". */
export function formatEloChange(change: number): string {
  const r = Math.round(change);
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : "0";
}

export function formatPercent(p: number | null): string {
  return p === null ? "–" : `${p.toFixed(1)}%`;
}

/** Elo for display: whole number. */
export function formatElo(elo: number): string {
  return Math.round(elo).toString();
}

/** Match length for display: "8:05", "1:02:09"; "–" when unknown. */
export function formatDuration(ms: number | null): string {
  if (ms === null) return "–";
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** A player's name with their all-time rank, e.g. "Helmuts (#1)"; unranked players get no suffix. */
export function withRank(name: string, rank: number | undefined): string {
  return rank ? `${name} (#${rank})` : name;
}
