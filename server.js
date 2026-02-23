// server.js
// Football Penalty Shootout WebSocket Server (supports 1 or 2 selections based on client level)

const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Create HTTP server for static files
const server = http.createServer((req, res) => {
  let filePath = '.' + req.url;
  if (filePath === './') filePath = './index.html';
  
  const extname = String(path.extname(filePath)).toLowerCase();
  const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
  };
  
  const contentType = mimeTypes[extname] || 'application/octet-stream';
  
  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('File not found');
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Server error: ' + error.code);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

// Create WebSocket server
const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ server });

let players = []; // [{ ws, id, name }]
let idSeq = 1;

let game = {
  phase: 'waiting', // 'waiting' | 'tossChoosing' | 'tossFlipping' | 'shooting'
  round: 0, // Current round (1-5, then sudden death)
  currentShooter: null, // ws of current shooter
  currentGoalkeeper: null, // ws of current goalkeeper
  firstShooter: null, // who shoots first
  secondShooter: null, // who shoots second
  score1: 0, // goals scored by player 1
  score2: 0, // goals scored by player 2
  penalties1: 0, // penalties taken by player 1
  penalties2: 0, // penalties taken by player 2
  maxRounds: 5, // Standard 5 rounds
  suddenDeath: false
};

let choices = {}; // per-penalty choices: { shooter: [...], goalkeeper: [...] }

let toss = {
  picks: {}, // { [id]: 'heads'|'tails' }
  sidesTaken: {}, // { heads: id|null, tails: id|null }
  flipperId: null, // id of player who flips
  winnerId: null,
  outcome: null
};

function safeSend(ws, data) {
  try {
    if (ws?.readyState === ws.OPEN) {
      ws.send(JSON.stringify(data));
    }
  } catch (e) {
    console.error('Send error:', e);
  }
}

function broadcast(data) {
  players.forEach(p => safeSend(p.ws, data));
}

function resetMatch() {
  game = {
    phase: 'waiting',
    round: 0,
    currentShooter: null,
    currentGoalkeeper: null,
    firstShooter: null,
    secondShooter: null,
    score1: 0,
    score2: 0,
    penalties1: 0,
    penalties2: 0,
    maxRounds: 5,
    suddenDeath: false
  };
  choices = {};
  toss = { picks: {}, sidesTaken: {}, flipperId: null, winnerId: null, outcome: null };
  console.log('🔄 Match reset.');
}

function startMatchIfReady() {
  if (players.length === 2 && game.phase === 'waiting') {
    game.phase = 'tossChoosing';
    broadcast({ type: 'tossStart' });
    console.log('🪙 Toss started.');
  }
}

function playerById(id) {
  return players.find(p => p.id === id);
}

function otherPlayer(id) {
  return players.find(p => p.id !== id);
}

// ========== TOSS HANDLERS ==========
function handleTossChooseSide(ws, id, side) {
  if (game.phase !== 'tossChoosing') return;
  if (side !== 'heads' && side !== 'tails') {
    return safeSend(ws, { type: 'tossSideAck', ok: false, message: 'Invalid side.' });
  }
  
  if (toss.sidesTaken[side] && toss.sidesTaken[side] !== id) {
    return safeSend(ws, { type: 'tossSideAck', ok: false, message: 'Side already taken. Choose the other.' });
  }
  
  const prev = toss.picks[id];
  if (prev && prev !== side) {
    delete toss.sidesTaken[prev];
  }
  
  toss.picks[id] = side;
  toss.sidesTaken[side] = id;
  safeSend(ws, { type: 'tossSideAck', ok: true, yourSide: side });
  
  if (toss.sidesTaken.heads && toss.sidesTaken.tails) {
    game.phase = 'tossFlipping';
    toss.flipperId = Math.random() < 0.5 ? toss.sidesTaken.heads : toss.sidesTaken.tails;
    players.forEach(p => {
      safeSend(p.ws, { type: 'tossSidesLocked', youAreFlipper: p.id === toss.flipperId });
    });
    console.log(`🪙 Toss sides locked. Flipper: P${toss.flipperId}`);
  }
}

function handleTossFlip(ws, id) {
  if (game.phase !== 'tossFlipping') return;
  if (id !== toss.flipperId) return;
  
  toss.outcome = Math.random() < 0.5 ? 'heads' : 'tails';
  toss.winnerId = toss.sidesTaken[toss.outcome];
  broadcast({
    type: 'tossResult',
    outcome: toss.outcome,
    winnerId: toss.winnerId,
    winnerSide: toss.outcome
  });
  console.log(`🪙 Toss result: ${toss.outcome}, winner P${toss.winnerId}`);
}

function handleTossChooseRole(ws, id, role) {
  if (game.phase !== 'tossFlipping') return;
  if (id !== toss.winnerId) return;
  if (role !== 'shootFirst' && role !== 'goalkeepFirst') return;
  
  const winner = playerById(id);
  const loser = otherPlayer(id);
  if (!winner || !loser) return;
  
  if (role === 'shootFirst') {
    game.firstShooter = winner.ws;
    game.secondShooter = loser.ws;
  } else {
    game.firstShooter = loser.ws;
    game.secondShooter = winner.ws;
  }
  
  startPenaltyShootout();
  console.log(`⚽ Winner P${id} chose ${role}. Shootout starts!`);
}

function startPenaltyShootout() {
  game.phase = 'shooting';
  game.round = 1;
  game.currentShooter = game.firstShooter;
  game.currentGoalkeeper = game.secondShooter;
  
  players.forEach(p => {
    const yourRole = (p.ws === game.currentShooter) ? 'shooting' : 'goalkeeping';
    safeSend(p.ws, { type: 'rolesAssigned', yourRole, round: game.round });
  });
  
  broadcast({
    type: 'update',
    round: game.round,
    score1: game.score1,
    score2: game.score2,
    penalties1: game.penalties1,
    penalties2: game.penalties2,
    currentShooter: game.currentShooter === players[0].ws ? 1 : 2,
    maxRounds: game.maxRounds,
    suddenDeath: game.suddenDeath
  });
  
  console.log(`⚽ Round ${game.round} started. Shooter: ${game.currentShooter === players[0].ws ? 'P1' : 'P2'}`);
}

// ========== PENALTY HANDLING WITH LEVEL-BASED LOGIC ==========
function handleChoice(playerWs, data) {
  if (game.phase !== 'shooting') return;
  
  const role = (playerWs === game.currentShooter) ? 'shooter' :
               (playerWs === game.currentGoalkeeper) ? 'goalkeeper' : null;
  if (!role) return;
  
  // Get the expected number of selections from client. Default to 2 for backward compatibility.
  const expectedSelections = Math.min(2, Math.max(1, parseInt(data.maxSelections || 2)));
  
  // Validate that we received an array with correct number of choices
  if (!Array.isArray(data.value) || data.value.length !== expectedSelections) {
    return safeSend(playerWs, {
      type: 'error',
      message: `You must select exactly ${expectedSelections} zone${expectedSelections > 1 ? 's' : ''}.`
    });
  }
  
  // Validate each choice
  const validChoices = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'];
  for (let choice of data.value) {
    if (!validChoices.includes(choice)) {
      return safeSend(playerWs, {
        type: 'error',
        message: 'Invalid zone selection.'
      });
    }
  }
  
  // For multiple selections, ensure no duplicates
  if (expectedSelections > 1 && new Set(data.value).size !== data.value.length) {
    return safeSend(playerWs, {
      type: 'error',
      message: 'Cannot select the same zone multiple times.'
    });
  }
  
  choices[role] = data.value.slice().sort(); // Sort for consistent comparison
  
  if (choices.shooter && choices.goalkeeper) {
    const shooterChoices = choices.shooter;
    const goalkeeperChoices = choices.goalkeeper;
    
    // NEW LOGIC: Supports both 1-zone and 2-zone gameplay
    // For 1-zone: save if zones match exactly
    // For 2-zone: save if shooter zones are completely covered by keeper zones
    const goalkeeperSet = new Set(goalkeeperChoices);
    const overlappingZones = shooterChoices.filter(zone => goalkeeperSet.has(zone));
    const overlapCount = overlappingZones.length;
    const shooterZoneCount = shooterChoices.length;
    
    // Determine if it's a save based on level:
    // Level 1 (1 zone): save if overlap = 1 (complete match)
    // Level 2 (2 zones): save if overlap = 2 (complete coverage)
    const isCompleteOverlap = (overlapCount === shooterZoneCount);
    const isGoal = !isCompleteOverlap;
    
    // Update scores and penalties
    const shooterIsPlayer1 = game.currentShooter === players[0].ws;
    if (shooterIsPlayer1) {
      game.penalties1++;
      if (isGoal) game.score1++;
    } else {
      game.penalties2++;
      if (isGoal) game.score2++;
    }
    
    // Send personalized messages to each player
    const shooterPlayer = shooterIsPlayer1 ? players[0] : players[1];
    const goalkeeperPlayer = shooterIsPlayer1 ? players[1] : players[0];
    
    // Helper function to format zone names
    function formatZones(zones) {
      return zones.map(zone => zone.toUpperCase().replace('-', ' ')).join(' & ');
    }
    
    if (isGoal) {
      // GOAL SCORED
      const uncoveredZones = shooterChoices.filter(zone => !goalkeeperSet.has(zone));
      safeSend(shooterPlayer.ws, {
        type: 'penaltyResult',
        outcome: 'goal',
        shooterChoice: shooterChoices,
        goalkeeperChoice: goalkeeperChoices,
        isGoal: true,
        overlappingZones: overlappingZones,
        personalMessage: shooterZoneCount === 1 
          ? `🎯 GOAL! Shot to ${formatZones(shooterChoices)}, keeper chose ${formatZones(goalkeeperChoices)}!`
          : `🎯 GOAL! Shot to ${formatZones(shooterChoices)}, keeper covered ${overlapCount}/${shooterZoneCount} zone${shooterZoneCount > 1 ? 's' : ''}!`
      });
      
      safeSend(goalkeeperPlayer.ws, {
        type: 'penaltyResult',
        outcome: 'goal',
        shooterChoice: shooterChoices,
        goalkeeperChoice: goalkeeperChoices,
        isGoal: true,
        overlappingZones: overlappingZones,
        personalMessage: shooterZoneCount === 1
          ? `😔 GOAL CONCEDED! You chose ${formatZones(goalkeeperChoices)}, shooter chose ${formatZones(shooterChoices)}!`
          : `😔 GOAL CONCEDED! Covered ${formatZones(overlappingZones)} but missed ${formatZones(uncoveredZones)}!`
      });
    } else {
      // GOAL SAVED (Complete overlap)
      safeSend(shooterPlayer.ws, {
        type: 'penaltyResult',
        outcome: 'save',
        shooterChoice: shooterChoices,
        goalkeeperChoice: goalkeeperChoices,
        isGoal: false,
        overlappingZones: overlappingZones,
        personalMessage: shooterZoneCount === 1
          ? `🚫 SAVED! Both chose ${formatZones(shooterChoices)}!`
          : `🚫 SAVED! Keeper perfectly covered both your zones: ${formatZones(shooterChoices)}!`
      });
      
      safeSend(goalkeeperPlayer.ws, {
        type: 'penaltyResult',
        outcome: 'save',
        shooterChoice: shooterChoices,
        goalkeeperChoice: goalkeeperChoices,
        isGoal: false,
        overlappingZones: overlappingZones,
        personalMessage: shooterZoneCount === 1
          ? `🥅 PERFECT SAVE! Both chose ${formatZones(shooterChoices)}!`
          : `🥅 PERFECT SAVE! Completely covered shooter's ${formatZones(shooterChoices)}!`
      });
    }
    
    console.log(`⚽ Level ${shooterZoneCount} Penalty: Shooter [${shooterChoices.join(', ')}], Keeper [${goalkeeperChoices.join(', ')}] => ${isGoal ? 'GOAL' : 'SAVE'} (${overlapCount}/${shooterZoneCount} overlap)`);
    
    choices = {};
    
    setTimeout(() => {
      checkRoundCompletion();
    }, 5000); // Longer delay for visualization
  }
}

function checkRoundCompletion() {
  // Check if both players have taken their penalty in this round
  const player1Penalties = game.penalties1;
  const player2Penalties = game.penalties2;
  
  // Determine if round is complete
  let roundComplete = false;
  if (!game.suddenDeath) {
    // Regular rounds (1-5)
    roundComplete = (player1Penalties === game.round && player2Penalties === game.round);
    if (roundComplete && game.round < game.maxRounds) {
      // Move to next round
      game.round++;
      switchRoles();
    } else if (roundComplete && game.round === game.maxRounds) {
      // Check if match is decided or needs sudden death
      if (game.score1 !== game.score2) {
        endMatch();
        return;
      } else {
        // Start sudden death
        game.suddenDeath = true;
        game.round++;
        switchRoles();
      }
    } else {
      // Same round, switch shooter
      switchRoles();
    }
  } else {
    // Sudden death - check after each pair
    if (player1Penalties === player2Penalties) {
      // Both have taken penalty in sudden death round
      if (game.score1 !== game.score2) {
        endMatch();
        return;
      } else {
        // Still tied, continue sudden death
        game.round++;
        switchRoles();
      }
    } else {
      // Switch to other player
      switchRoles();
    }
  }
  
  // Continue with next penalty
  continueShootout();
}

function switchRoles() {
  // Switch shooter and goalkeeper
  const temp = game.currentShooter;
  game.currentShooter = game.currentGoalkeeper;
  game.currentGoalkeeper = temp;
}

function continueShootout() {
  players.forEach(p => {
    const yourRole = (p.ws === game.currentShooter) ? 'shooting' : 'goalkeeping';
    safeSend(p.ws, { type: 'rolesAssigned', yourRole, round: game.round });
  });
  
  broadcast({
    type: 'update',
    round: game.round,
    score1: game.score1,
    score2: game.score2,
    penalties1: game.penalties1,
    penalties2: game.penalties2,
    currentShooter: game.currentShooter === players[0].ws ? 1 : 2,
    maxRounds: game.maxRounds,
    suddenDeath: game.suddenDeath
  });
  
  console.log(`⚽ Round ${game.round} - Next shooter: ${game.currentShooter === players[0].ws ? 'P1' : 'P2'}`);
}

function endMatch() {
  let result, message;
  if (game.score1 > game.score2) {
    result = 'player1Won';
    message = `Player 1 wins ${game.score1}-${game.score2}!`;
  } else if (game.score2 > game.score1) {
    result = 'player2Won';
    message = `Player 2 wins ${game.score2}-${game.score1}!`;
  } else {
    result = 'tie';
    message = `Match tied ${game.score1}-${game.score2}!`;
  }
  
  broadcast({
    type: 'matchOver',
    result,
    final: {
      score1: game.score1,
      score2: game.score2,
      penalties1: game.penalties1,
      penalties2: game.penalties2,
      rounds: game.round,
      suddenDeath: game.suddenDeath
    },
    playerNames: {
      player1: players[0]?.name || 'Player 1',
      player2: players[1]?.name || 'Player 2'
    },
    message
  });
  
  console.log(`🏆 Match over: ${message}`);
  resetMatch();
}

// ========== SERVER LIFECYCLE ==========
wss.on('connection', ws => {
  if (players.length >= 2) {
    safeSend(ws, { type: 'full', message: 'Room full. Try again later.' });
    ws.close(1013, 'Room full');
    return;
  }
  
  const id = idSeq++;
  players.push({ ws, id, name: `Player ${id}` });
  console.log(`👋 Client connected: P${id}`);
  safeSend(ws, { type: 'hello', id, message: 'Connected. Wait for opponent...' });
  
  if (players.length === 2) {
    setTimeout(() => startMatchIfReady(), 500);
  }
  
  ws.on('message', raw => {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    
    console.log(`📨 Message from P${id}:`, msg.type);
    switch (msg.type) {
      case 'setPlayerName':
        const player = players.find(p => p.ws === ws);
        if (player) {
          player.name = msg.playerName || `Player ${id}`;
        }
        break;
        
      case 'tossChooseSide':
        handleTossChooseSide(ws, id, msg.side);
        break;
        
      case 'tossFlip':
        handleTossFlip(ws, id);
        break;
        
      case 'tossChooseRole':
        handleTossChooseRole(ws, id, msg.role);
        break;
        
      case 'choice':
        handleChoice(ws, msg); // Pass the entire message object with maxSelections
        break;
        
      default:
        safeSend(ws, { type: 'error', message: 'Unknown message type.' });
        break;
    }
  });
  
  ws.on('close', () => {
    console.log(`👋 Client disconnected: P${id}`);
    players = players.filter(p => p.ws !== ws);
    resetMatch();
    if (players.length === 1) {
      safeSend(players[0].ws, { type: 'reset', message: 'Opponent disconnected. Waiting for a new player.' });
    }
  });
  
  ws.on('error', err => console.error('🚨 WS error:', err));
});

server.listen(PORT, () => {
  console.log(`⚽ Football Penalty Shootout Server started on port ${PORT}`);
  console.log(`🌐 Access game at: http://localhost:${PORT}`);
  console.log(`🥅 Features: Realistic Penalty Shootout, Personalized Messages, Player Statistics`);
  console.log(`🎯 NEW: Level-based Selection System - Supports both 1-zone and 2-zone gameplay`);
  console.log(`📊 Level 1: Single zone selection (exact match for save)`);
  console.log(`📊 Level 2: Dual zone selection (complete coverage for save)`);
  console.log('⏳ Waiting for players to connect...');
});
