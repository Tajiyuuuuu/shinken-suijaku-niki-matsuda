const images = [
  "LINE_ALBUM_にき 素材_261218_1.jpg",
  "LINE_ALBUM_にき 素材_261218_2.jpg",
  "LINE_ALBUM_にき 素材_261218_3.jpg",
  "LINE_ALBUM_にき 素材_261218_4.jpg",
  "LINE_ALBUM_にき 素材_261218_5.jpg",
  "LINE_ALBUM_にき 素材_261218_6.jpg",
  "LINE_ALBUM_にき 素材_261218_7.jpg",
  "LINE_ALBUM_にき 素材_261218_8.jpg",
  "LINE_ALBUM_にき 素材_261218_9.jpg",
  "LINE_ALBUM_にき 素材_261218_10.jpg",
  "LINE_ALBUM_にき 素材_261218_11.jpg",
  "LINE_ALBUM_にき 素材_261218_12.jpg",
  "LINE_ALBUM_にき 素材_261218_17.jpg",
  "LINE_ALBUM_にき 素材_261218_18.jpg",
  "LINE_ALBUM_にき 素材_261218_19.jpg",
  "LINE_ALBUM_にき 素材_261218_21.jpg",
  "LINE_ALBUM_にき 素材_261218_22.jpg",
  "LINE_ALBUM_にき 素材_261218_23.jpg",
  "LINE_ALBUM_にき 素材_261218_24.jpg",
  "LINE_ALBUM_にき 素材_261218_25.jpg",
  "LINE_ALBUM_にき 素材_261218_26.jpg",
  "LINE_ALBUM_にき 素材_261218_27.jpg",
  "LINE_ALBUM_にき 素材_261218_28.jpg",
  "LINE_ALBUM_にき 素材_261218_29.jpg",
  "LINE_ALBUM_にき 素材_261218_30.jpg",
  "LINE_ALBUM_にき 素材_261218_31.jpg",
  "LINE_ALBUM_にき 素材_261218_32.jpg",
  "LINE_ALBUM_にき 素材_261218_33.jpg",
  "LINE_ALBUM_にき 素材_261218_34.jpg",
  "LINE_ALBUM_にき 素材_261218_35.jpg",
  "LINE_ALBUM_にき 素材_261218_36.jpg",
  "LINE_ALBUM_にき 素材_261218_37.jpg",
  "LINE_ALBUM_にき 素材_261218_38.jpg",
  "LINE_ALBUM_にき 素材_261218_39.jpg"
];

const board = document.querySelector("#board");
const moveCount = document.querySelector("#moveCount");
const pairCount = document.querySelector("#pairCount");
const timeCount = document.querySelector("#timeCount");
const modal = document.querySelector("#completeModal");
const completeText = document.querySelector("#completeText");
const titleScreen = document.querySelector("#titleScreen");
const turnBanner = document.querySelector("#turnBanner");

let pairTotal = 10;
let moves = 0;
let matches = 0;
let firstCard = null;
let secondCard = null;
let locked = false;
let elapsed = 0;
let timerId = null;

let isOnline = false;
let isHost = false;
let localPlayer = 0;
let turnPlayer = 0;
let scores = [0, 0];
let peer = null;
let connection = null;
let deck = [];
let matchStreak = 0;

function showComboCharacter() {
  const character = document.querySelector("#comboCharacter");
  character.hidden = false;
  character.style.animation = "none";
  void character.offsetWidth;
  character.style.animation = "combo-pop 1.8s ease both";

  const flash = document.createElement("div");
  flash.className = "rainbow-flash";
  document.body.appendChild(flash);

  setTimeout(() => {
    character.hidden = true;
    flash.remove();
  }, 1800);
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

function startTimer() {
  if (timerId) return;
  timerId = setInterval(() => {
    elapsed++;
    timeCount.textContent = formatTime(elapsed);
  }, 1000);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
}

function makeDeck() {
  const selected = shuffle(images).slice(0, pairTotal);
  return shuffle([...selected, ...selected].map((image) => ({ image })));
}

function updateStats() {
  moveCount.textContent = String(moves);
  pairCount.textContent = isOnline ? `${matches} / ${pairTotal}` : `${matches} / ${pairTotal}`;

  if (isOnline) {
    const isMyTurn = turnPlayer === localPlayer;
    turnBanner.hidden = false;
    turnBanner.textContent = `${isMyTurn ? "あなた" : "相手"}のターン  あなた:${scores[0]} 相手:${scores[1]}`;
  } else {
    turnBanner.hidden = true;
  }
}

function startGame() {
  stopTimer();
  moves = 0;
  matches = 0;
  elapsed = 0;
  firstCard = null;
  secondCard = null;
  locked = false;
  turnPlayer = 0;
  scores = [0, 0];
  matchStreak = 0;
  timeCount.textContent = "00:00";
  modal.hidden = true;

  deck = makeDeck();
  renderBoard(deck);
  updateStats();

  if (isOnline && isHost) broadcastState();
}

function renderBoard(cards) {
  deck = cards;
  board.style.setProperty("--columns", pairTotal >= 15 ? "6" : pairTotal <= 6 ? "4" : "5");
  board.innerHTML = "";

  deck.forEach((item, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";
    card.dataset.image = item.image;
    card.dataset.index = String(index);
    card.setAttribute("aria-label", "カード");
    card.innerHTML = `
      <span class="card-inner">
        <span class="card-face card-back"></span>
        <span class="card-face card-front">
          <img src="assets/${encodeURIComponent(item.image)}" alt="">
        </span>
      </span>`;
    card.addEventListener("click", () => flipCard(card));
    board.appendChild(card);
  });
}

function restoreVisualState(state) {
  const previousMatches = matches;
  matches = state.matches;
  moves = state.moves;
  turnPlayer = state.turnPlayer;
  scores = state.scores;
  locked = false;
  firstCard = null;
  secondCard = null;

  document.querySelectorAll(".card").forEach((card) => {
    card.classList.remove("flipped", "matched");
  });
  state.matchedIndexes.forEach((index) => {
    document.querySelector(`[data-index="${index}"]`)?.classList.add("matched", "flipped");
  });
  state.openIndexes.forEach((index) => {
    document.querySelector(`[data-index="${index}"]`)?.classList.add("flipped");
  });
  if (state.matches > previousMatches) {
    matchStreak++;
    if (matchStreak >= 2) showComboCharacter();
  }
  updateStats();
}

function getMatchedIndexes() {
  return [...document.querySelectorAll(".card.matched")].map((card) => Number(card.dataset.index));
}

function getOpenIndexes() {
  return [...document.querySelectorAll(".card.flipped:not(.matched)")].map((card) => Number(card.dataset.index));
}

function broadcastState(openIndexes = getOpenIndexes()) {
  if (!isHost || !connection?.open) return;
  connection.send({
    type: "state",
    deck,
    pairTotal,
    moves,
    matches,
    turnPlayer,
    scores,
    matchedIndexes: getMatchedIndexes(),
    openIndexes
  });
}

function flipCard(card, bypassTurn = false) {
  if (locked || card === firstCard || card.classList.contains("matched")) return;
  if (isOnline && !bypassTurn && turnPlayer !== localPlayer) return;
  if (isOnline && !isHost) {
    connection?.send({ type: "flip", index: Number(card.dataset.index) });
    return;
  }

  startTimer();
  card.classList.add("flipped");
  card.setAttribute("aria-label", "めくられたカード");

  if (!firstCard) {
    firstCard = card;
    if (isOnline) broadcastState([Number(card.dataset.index)]);
    return;
  }

  secondCard = card;
  moves++;
  locked = true;
  moveCount.textContent = String(moves);

  if (firstCard.dataset.image === secondCard.dataset.image) {
    firstCard.classList.add("matched");
    secondCard.classList.add("matched");
    firstCard.setAttribute("aria-label", "ペア成立");
    secondCard.setAttribute("aria-label", "ペア成立");
    matches++;
    matchStreak++;
    if (matchStreak >= 2) showComboCharacter();
    if (isOnline) {
      scores[turnPlayer]++;
      broadcastState();
    }
    pairCount.textContent = `${matches} / ${pairTotal}`;
    firstCard = null;
    secondCard = null;
    locked = false;
    updateStats();

    if (matches === pairTotal) finishGame();
    return;
  }

  if (isOnline) broadcastState([Number(firstCard.dataset.index), Number(secondCard.dataset.index)]);

  setTimeout(() => {
    firstCard.classList.remove("flipped");
    secondCard.classList.remove("flipped");
    firstCard.setAttribute("aria-label", "カード");
    secondCard.setAttribute("aria-label", "カード");
    firstCard = null;
    secondCard = null;
    locked = false;
    matchStreak = 0;
    if (isOnline) {
      turnPlayer = turnPlayer === 0 ? 1 : 0;
      matchStreak = 0;
      broadcastState([]);
      updateStats();
    }
  }, 850);
}

function finishGame() {
  stopTimer();
  setTimeout(() => {
    if (isOnline) {
      if (scores[0] === scores[1]) completeText.textContent = "引き分け！";
      else if (scores[localPlayer] > scores[localPlayer === 0 ? 1 : 0]) completeText.textContent = "あなたの勝ち！";
      else completeText.textContent = "相手の勝ち！";
    } else {
      completeText.textContent = `${moves}手・${formatTime(elapsed)}でクリア！`;
    }
    modal.hidden = false;
    document.querySelector("#playAgainButton").focus();
  }, 480);
}

document.querySelectorAll(".difficulty button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".difficulty button").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    pairTotal = Number(button.dataset.pairs);
    startGame();
  });
});

document.querySelector("#resetButton").addEventListener("click", startGame);
document.querySelector("#playAgainButton").addEventListener("click", startGame);

document.querySelector("#titleButton").addEventListener("click", () => {
  stopTimer();
  modal.hidden = true;
  locked = false;
  firstCard = null;
  secondCard = null;
  matchStreak = 0;
  isOnline = false;
  isHost = false;
  turnBanner.hidden = true;

  if (connection) {
    connection.close();
    connection = null;
  }
  if (peer) {
    peer.destroy();
    peer = null;
  }

  document.querySelector("#titleButtons").hidden = false;
  document.querySelector("#onlineLobby").hidden = true;
  document.querySelector("#roomStatus").textContent = "";
  document.querySelector("#roomCode").value = "";
  titleScreen.classList.remove("hidden");
});

document.querySelector("#startButton").addEventListener("click", () => {
  isOnline = false;
  titleScreen.classList.add("hidden");
  startGame();
});

document.querySelector("#onlineButton").addEventListener("click", () => {
  document.querySelector("#titleButtons").hidden = true;
  document.querySelector("#onlineLobby").hidden = false;
});

document.querySelector("#backButton").addEventListener("click", () => {
  document.querySelector("#onlineLobby").hidden = true;
  document.querySelector("#titleButtons").hidden = false;
});

document.querySelector("#copyLinkButton").addEventListener("click", async () => {
  const button = document.querySelector("#copyLinkButton");
  const gameUrl = window.location.href;

  try {
    await navigator.clipboard.writeText(gameUrl);
  } catch {
    const input = document.createElement("textarea");
    input.value = gameUrl;
    input.style.position = "fixed";
    input.style.opacity = "0";
    document.body.appendChild(input);
    input.select();
    document.execCommand("copy");
    input.remove();
  }

  button.textContent = "リンクをコピーしました！";
  setTimeout(() => {
    button.textContent = "ゲームのリンクをコピー";
  }, 1800);
});

function beginOnline() {
  isOnline = true;
  titleScreen.classList.add("hidden");
  startGame();
}

document.querySelector("#hostButton").addEventListener("click", () => {
  if (typeof Peer === "undefined") {
    document.querySelector("#roomStatus").textContent = "通信ライブラリを読み込めませんでした";
    return;
  }
  isHost = true;
  localPlayer = 0;
  const code = `NIKI${Math.random().toString(36).slice(2, 8).toUpper}`;
  document.querySelector("#roomStatus").textContent = `接続待機中… 部屋コード: ${code}`;
  peer = new Peer(code);
  peer.on("open", () => {
    document.querySelector("#roomStatus").textContent = `部屋コード: ${code}（相手を待っています）`;
  });
  peer.on("connection", (incoming) => {
    connection = incoming;
    connection.on("open", () => {
      document.querySelector("#roomStatus").textContent = "相手が参加しました";
      beginOnline();
    });
    connection.on("data", (data) => {
      if (data.type === "flip" && turnPlayer === 1) {
        const card = document.querySelector(`[data-index="${data.index}"]`);
        if (card) flipCard(card, true);
      }
    });
  });
  peer.on("error", (error) => {
    document.querySelector("#roomStatus").textContent = `接続エラー: ${error.type}`;
  });
});

document.querySelector("#joinButton").addEventListener("click", () => {
  if (typeof Peer === "undefined") {
    document.querySelector("#roomStatus").textContent = "通信ライブラリを読み込めませんでした";
    return;
  }
  const code = document.querySelector("#roomCode").value.trim().toUpperCase();
  if (!code) return;
  isHost = false;
  localPlayer = 1;
  document.querySelector("#roomStatus").textContent = "部屋に接続中…";
  peer = new Peer();
  peer.on("open", () => {
    connection = peer.connect(code);
    connection.on("open", () => {
      document.querySelector("#roomStatus").textContent = "接続しました";
    });
    connection.on("data", (data) => {
      if (data.type === "state") {
        isOnline = true;
        pairTotal = data.pairTotal;
        renderBoard(data.deck);
        restoreVisualState(data);
        if (titleScreen && !titleScreen.classList.contains("hidden")) {
          titleScreen.classList.add("hidden");
          isOnline = true;
        }
      }
    });
  });
  peer.on("error", (error) => {
    document.querySelector("#roomStatus").textContent = `接続エラー: ${error.type}`;
  });
});

startGame();
