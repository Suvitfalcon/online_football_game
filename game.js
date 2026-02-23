// game.js
// Football Penalty Shootout Client with Level-based 1 or 2 Selection Logic

document.addEventListener('DOMContentLoaded', () => {
  console.log('⚽ Football Penalty Shootout Game - Level-based selection');

  // ========== DOM Elements ==========
  const startScreen = document.getElementById('start-screen');
  const gameScreen = document.getElementById('game-screen');
  const resultScreen = document.getElementById('result-screen');
  const tossScreen = document.getElementById('toss-screen');
  const connectButton = document.getElementById('connect-button');
  const connectionStatus = document.getElementById('connection-status');

  // Profile elements
  const playerNameInput = document.getElementById('player-name');
  const playerStatusSelect = document.getElementById('player-status');
  const avatarDisplay = document.getElementById('avatar-display');
  const avatarInitials = document.getElementById('avatar-initials');
  const avatarImage = document.getElementById('avatar-image');
  const avatarUpload = document.getElementById('avatar-upload');
  const uploadAvatarBtn = document.getElementById('upload-avatar-btn');
  const removeAvatarBtn = document.getElementById('remove-avatar-btn');
  const gamesPlayedStat = document.getElementById('games-played');
  const gamesWonStat = document.getElementById('games-won');
  const winRateStat = document.getElementById('win-rate');

  // Game HUD elements
  const roleInfo = document.getElementById('role-info');
  const scoreInfo = document.getElementById('score-info');
  const roundInfo = document.getElementById('round-info');
  const gameStatus = document.getElementById('game-status');

  // Level selector elements
  const levelOptions = document.querySelectorAll('.level-option');
  const levelInfoSpan = document.getElementById('selected-level-info');

  // NEW: Penalty setup elements (Updated for level-based selection)
  const keeperButtons = document.querySelectorAll('.keeper-btn');
  const shooterButtons = document.querySelectorAll('.shooter-btn');
  const goalZones = document.querySelectorAll('.goal-zone');
  const goalkeeperControls = document.getElementById('goalkeeper-controls');
  const shooterControls = document.getElementById('shooter-controls');
  const confirmKeeperBtn = document.getElementById('confirm-keeper-choice');
  const confirmShooterBtn = document.getElementById('confirm-shooter-choice');
  const keeperSelectionCount = document.getElementById('keeper-selection-count');
  const shooterSelectionCount = document.getElementById('shooter-selection-count');

  // Result elements
  const playAgainButton = document.getElementById('play-again-button');
  const exitButton = document.getElementById('exit-button');

  // Personal result popup
  const personalResultPopup = document.getElementById('personal-result-popup');
  const personalResultOk = document.getElementById('personal-result-ok');

  // Toss elements
  const tossChooseSide = document.getElementById('toss-choose-side');
  const tossFlip = document.getElementById('toss-flip');
  const tossWinnerChoose = document.getElementById('toss-winner-choose');
  const chooseHeadsBtn = document.getElementById('choose-heads');
  const chooseTailsBtn = document.getElementById('choose-tails');
  const tossSideStatus = document.getElementById('toss-side-status');
  const coinEl = document.getElementById('coin');
  const flipCoinBtn = document.getElementById('flip-coin-btn');
  const tossFlipStatus = document.getElementById('toss-flip-status');
  const tossWinnerText = document.getElementById('toss-winner-text');
  const chooseShootFirstBtn = document.getElementById('choose-shoot-first');
  const chooseGoalkeepFirstBtn = document.getElementById('choose-goalkeep-first');

  // ========== Game State Variables ==========
  let ws = null;
  let isConnected = false;
  let myId = null;
  let gameOver = false;
  let myRole = null;
  let isFlipper = false;
  let myTossSide = null;
  let matchData = null;
  let opponentName = 'Opponent';

  // NEW: Level-based Multi-Selection Game Logic
  let gameLevel = 1; // Default to Level 1
  let maxSelections = 1; // Will be set based on level (1 for Level 1, 2 for Level 2)
  let selectedKeeperZones = [];
  let selectedShooterZones = [];

  // Player profile
  let playerProfile = {
    name: '',
    status: 'ready',
    avatar: null,
    gamesPlayed: 0,
    gamesWon: 0,
    winRate: 0
  };

  // Player stats tracking
  let playerStats = {
    myStats: {
      goalsScored: 0,
      penaltiesTaken: 0,
      savesMade: 0,
      penaltiesFaced: 0
    },
    opponentStats: {
      goalsScored: 0,
      penaltiesTaken: 0,
      savesMade: 0,
      penaltiesFaced: 0
    }
  };

  // ========== NEW: Level Management Functions ==========
  function updateGameLevel(level) {
    gameLevel = level;
    maxSelections = level; // Level 1 = 1 selection, Level 2 = 2 selections
    
    // Update selection counters text
    updateSelectionCounters();
    
    // Update info display
    if (levelInfoSpan) {
      if (level === 1) {
        levelInfoSpan.textContent = 'Level 1: Single zone selection for both goalkeeper and shooter';
      } else {
        levelInfoSpan.textContent = 'Level 2: Select 2 zones strategically for advanced gameplay';
      }
    }
    
    console.log(`Game level set to: ${level}, Max selections: ${maxSelections}`);
  }

  // ========== NEW: Multi-Selection Functions ==========
  function resetSelections() {
    selectedKeeperZones = [];
    selectedShooterZones = [];
    
    // Remove selected states from all buttons
    keeperButtons.forEach(btn => btn.classList.remove('selected'));
    shooterButtons.forEach(btn => btn.classList.remove('selected'));
    
    // Hide confirm buttons
    confirmKeeperBtn?.classList.add('hidden');
    confirmShooterBtn?.classList.add('hidden');
    
    // Reset counters
    updateSelectionCounters();
  }

  function updateSelectionCounters() {
    if (keeperSelectionCount) {
      keeperSelectionCount.textContent = `Select ${maxSelections} zone${maxSelections > 1 ? 's' : ''} to defend: ${selectedKeeperZones.length}/${maxSelections}`;
    }
    
    if (shooterSelectionCount) {
      shooterSelectionCount.textContent = `Select ${maxSelections} zone${maxSelections > 1 ? 's' : ''} to target: ${selectedShooterZones.length}/${maxSelections}`;
    }
  }

  function handleKeeperSelection(button, choice) {
    const isSelected = selectedKeeperZones.includes(choice);
    
    if (isSelected) {
      // Deselect
      selectedKeeperZones = selectedKeeperZones.filter(zone => zone !== choice);
      button.classList.remove('selected');
    } else {
      // Select (if under limit)
      if (selectedKeeperZones.length < maxSelections) {
        selectedKeeperZones.push(choice);
        button.classList.add('selected');
      } else {
        return; // Max selections reached
      }
    }
    
    updateSelectionCounters();
    
    // Show/hide confirm button
    if (selectedKeeperZones.length === maxSelections) {
      confirmKeeperBtn?.classList.remove('hidden');
    } else {
      confirmKeeperBtn?.classList.add('hidden');
    }
  }

  function handleShooterSelection(button, choice) {
    const isSelected = selectedShooterZones.includes(choice);
    
    if (isSelected) {
      // Deselect
      selectedShooterZones = selectedShooterZones.filter(zone => zone !== choice);
      button.classList.remove('selected');
    } else {
      // Select (if under limit)
      if (selectedShooterZones.length < maxSelections) {
        selectedShooterZones.push(choice);
        button.classList.add('selected');
      } else {
        return; // Max selections reached
      }
    }
    
    updateSelectionCounters();
    
    // Show/hide confirm button
    if (selectedShooterZones.length === maxSelections) {
      confirmShooterBtn?.classList.remove('hidden');
    } else {
      confirmShooterBtn?.classList.add('hidden');
    }
  }

  // ========== Role Control Functions ==========
  function updateRoleControls() {
    if (myRole === 'goalkeeping') {
      goalkeeperControls?.classList.remove('hidden');
      shooterControls?.classList.add('hidden');
    } else if (myRole === 'shooting') {
      shooterControls?.classList.remove('hidden');
      goalkeeperControls?.classList.add('hidden');
    }
  }

  function enableKeeperControls(enabled) {
    keeperButtons.forEach(b => b.disabled = !enabled);
    if (!enabled) {
      confirmKeeperBtn?.classList.add('hidden');
    }
  }

  function enableShooterControls(enabled) {
    shooterButtons.forEach(b => b.disabled = !enabled);
    if (!enabled) {
      confirmShooterBtn?.classList.add('hidden');
    }
  }

  function enableControls(enabled) {
    if (enabled) {
      resetSelections();
    }
    
    enableKeeperControls(enabled && myRole === 'goalkeeping');
    enableShooterControls(enabled && myRole === 'shooting');
  }

  // ========== Goal Zone Functions ==========
  function resetGoalZones() {
    goalZones.forEach(zone => {
      zone.classList.remove('keeper-choice', 'shooter-choice', 'goal-scored', 'goal-saved', 'both-selected');
    });
  }

  function showPenaltyResult(keeperChoices, shooterChoices, isGoal, overlappingZones = []) {
    resetGoalZones();
    setTimeout(() => {
      // Show keeper choices (blue)
      if (Array.isArray(keeperChoices)) {
        keeperChoices.forEach(choice => {
          const keeperZone = document.querySelector(`[data-zone="${choice}"]`);
          if (keeperZone) {
            keeperZone.classList.add('keeper-choice');
          }
        });
      } else {
        const keeperZone = document.querySelector(`[data-zone="${keeperChoices}"]`);
        if (keeperZone) {
          keeperZone.classList.add('keeper-choice');
        }
      }

      setTimeout(() => {
        // Show shooter choices (orange)
        if (Array.isArray(shooterChoices)) {
          shooterChoices.forEach(choice => {
            const shooterZone = document.querySelector(`[data-zone="${choice}"]`);
            if (shooterZone) {
              shooterZone.classList.add('shooter-choice');
            }
          });
        } else {
          const shooterZone = document.querySelector(`[data-zone="${shooterChoices}"]`);
          if (shooterZone) {
            shooterZone.classList.add('shooter-choice');
          }
        }

        setTimeout(() => {
          // Show overlapping zones (purple)
          if (overlappingZones && overlappingZones.length > 0) {
            overlappingZones.forEach(zone => {
              const zoneEl = document.querySelector(`[data-zone="${zone}"]`);
              if (zoneEl) {
                zoneEl.classList.add('both-selected');
              }
            });
          }

          setTimeout(() => {
            if (isGoal) {
              // Goal scored - highlight non-overlapping shooter zones
              const shooterArray = Array.isArray(shooterChoices) ? shooterChoices : [shooterChoices];
              shooterArray.forEach(choice => {
                if (!overlappingZones.includes(choice)) {
                  const shooterZone = document.querySelector(`[data-zone="${choice}"]`);
                  if (shooterZone) shooterZone.classList.add('goal-scored');
                }
              });
            } else {
              // Goal saved - highlight overlapping zones
              overlappingZones.forEach(choice => {
                const savedZone = document.querySelector(`[data-zone="${choice}"]`);
                if (savedZone) savedZone.classList.add('goal-saved');
              });
            }
          }, 1000);
        }, 1000);
      }, 800);
    }, 300);
  }

  // ========== Profile Management Functions ==========
  function loadProfile() {
    const savedProfile = localStorage.getItem('footballProfile');
    if (savedProfile) {
      try {
        playerProfile = JSON.parse(savedProfile);
        updateProfileDisplay();
      } catch (e) {
        console.error('Error loading profile:', e);
      }
    }
  }

  function saveProfile() {
    localStorage.setItem('footballProfile', JSON.stringify(playerProfile));
  }

  function updateProfileDisplay() {
    if (playerNameInput && playerProfile.name) {
      playerNameInput.value = playerProfile.name;
    }
    
    if (playerStatusSelect && playerProfile.status) {
      playerStatusSelect.value = playerProfile.status;
    }
    
    updateAvatarDisplay();
    if (gamesPlayedStat) gamesPlayedStat.textContent = playerProfile.gamesPlayed;
    if (gamesWonStat) gamesWonStat.textContent = playerProfile.gamesWon;
    if (winRateStat) winRateStat.textContent = playerProfile.winRate + '%';
    
    // Update all screen avatars
    updateAvatarInScreen('toss');
    updateAvatarInScreen('game');
    updateAvatarInScreen('result');
  }

  function updateAvatarDisplay() {
    const name = playerProfile.name || 'Player';
    const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    if (avatarInitials) avatarInitials.textContent = initials;
    
    if (avatarImage && playerProfile.avatar) {
      avatarImage.src = playerProfile.avatar;
      avatarImage.classList.remove('hidden');
      if (avatarInitials) avatarInitials.style.display = 'none';
      removeAvatarBtn?.classList.remove('hidden');
    } else {
      if (avatarImage) avatarImage.classList.add('hidden');
      if (avatarInitials) avatarInitials.style.display = 'flex';
      removeAvatarBtn?.classList.add('hidden');
    }
  }

  function updateAvatarInScreen(screenType) {
    const initialsEl = document.getElementById(`${screenType}-avatar-initials`);
    const imageEl = document.getElementById(`${screenType}-avatar-image`);
    const nameEl = document.getElementById(`${screenType}-player-name`);
    
    if (initialsEl) {
      const name = playerProfile.name || 'Player';
      const initials = name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
      initialsEl.textContent = initials;
    }
    
    if (imageEl && playerProfile.avatar) {
      imageEl.src = playerProfile.avatar;
      imageEl.classList.remove('hidden');
      if (initialsEl) initialsEl.style.display = 'none';
    } else {
      if (imageEl) imageEl.classList.add('hidden');
      if (initialsEl) initialsEl.style.display = 'flex';
    }
    
    if (nameEl) {
      nameEl.textContent = playerProfile.name || 'Player';
    }
  }

  function updateGameStats(won) {
    playerProfile.gamesPlayed++;
    if (won) {
      playerProfile.gamesWon++;
    }
    playerProfile.winRate = Math.round((playerProfile.gamesWon / playerProfile.gamesPlayed) * 100);
    saveProfile();
    updateProfileDisplay();
  }

  // ========== Profile Event Listeners ==========
  playerNameInput?.addEventListener('input', (e) => {
    playerProfile.name = e.target.value.trim();
    saveProfile();
    updateAvatarDisplay();
    updateConnectionStatus();
  });

  playerStatusSelect?.addEventListener('change', (e) => {
    playerProfile.status = e.target.value;
    saveProfile();
  });

  uploadAvatarBtn?.addEventListener('click', () => {
    avatarUpload?.click();
  });

  removeAvatarBtn?.addEventListener('click', () => {
    playerProfile.avatar = null;
    saveProfile();
    updateAvatarDisplay();
  });

  avatarUpload?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        playerProfile.avatar = event.target.result;
        saveProfile();
        updateAvatarDisplay();
      };
      reader.readAsDataURL(file);
    }
  });

  function updateConnectionStatus() {
    const name = playerProfile.name.trim();
    if (!name) {
      if (connectionStatus) {
        connectionStatus.textContent = 'Please enter your name before connecting.';
      }
      if (connectButton) connectButton.disabled = true;
    } else {
      if (connectionStatus) {
        connectionStatus.textContent = `Ready to connect as ${name}. Click Connect to Play.`;
      }
      if (connectButton) connectButton.disabled = false;
    }
  }

  // ========== Game Flow Functions ==========
  function setStatus(text, cls = null) {
    if (gameStatus) {
      gameStatus.textContent = text || '';
      gameStatus.classList.remove('success', 'warning', 'danger');
      if (cls) gameStatus.classList.add(cls);
    }
  }

  function goToStart() {
    if (startScreen) startScreen.classList.remove('hidden');
    if (gameScreen) gameScreen.classList.add('hidden');
    if (resultScreen) resultScreen.classList.add('hidden');
    if (tossScreen) tossScreen.classList.add('hidden');
    hidePersonalResultPopup();
    updateConnectionStatus();
  }

  function goToToss() {
    if (startScreen) startScreen.classList.add('hidden');
    if (gameScreen) gameScreen.classList.add('hidden');
    if (resultScreen) resultScreen.classList.add('hidden');
    if (tossScreen) tossScreen.classList.remove('hidden');
    updateAvatarInScreen('toss');
    tossChooseSide?.classList.remove('hidden');
    tossFlip?.classList.add('hidden');
    tossWinnerChoose?.classList.add('hidden');
    if (tossSideStatus) tossSideStatus.textContent = 'Pick a side. The two players must pick different sides.';
    if (flipCoinBtn) flipCoinBtn.disabled = true;
    if (chooseHeadsBtn) chooseHeadsBtn.disabled = false;
    if (chooseTailsBtn) chooseTailsBtn.disabled = false;
    myTossSide = null;
    isFlipper = false;
  }

  function goToGame() {
    if (tossScreen) tossScreen.classList.add('hidden');
    if (resultScreen) resultScreen.classList.add('hidden');
    if (gameScreen) gameScreen.classList.remove('hidden');
    updateAvatarInScreen('game');
    resetGoalZones();
    updateRoleControls();
  }

  function goToResult(data) {
    if (gameScreen) gameScreen.classList.add('hidden');
    if (resultScreen) resultScreen.classList.remove('hidden');
    updateAvatarInScreen('result');
    populatePersonalResultScreen(data);
  }

  function resetHUD() {
    if (roleInfo) roleInfo.textContent = '';
    if (scoreInfo) scoreInfo.textContent = 'Score: 0 - 0';
    if (roundInfo) roundInfo.textContent = 'Round: 1 / 5';
    setStatus('');
    enableControls(false);
    resetGoalZones();
    resetSelections();
  }

  // ========== Stats Functions ==========
  function updatePlayerStats(data) {
    console.log('Updating player stats:', data);
    if (data.outcome === 'goal') {
      if (myRole === 'shooting') {
        playerStats.myStats.goalsScored++;
        playerStats.myStats.penaltiesTaken++;
        playerStats.opponentStats.penaltiesFaced++;
      } else {
        playerStats.opponentStats.goalsScored++;
        playerStats.opponentStats.penaltiesTaken++;
        playerStats.myStats.penaltiesFaced++;
      }
    } else if (data.outcome === 'save') {
      if (myRole === 'shooting') {
        playerStats.myStats.penaltiesTaken++;
        playerStats.opponentStats.savesMade++;
        playerStats.opponentStats.penaltiesFaced++;
      } else {
        playerStats.opponentStats.penaltiesTaken++;
        playerStats.myStats.savesMade++;
        playerStats.myStats.penaltiesFaced++;
      }
    }
    console.log('Updated player stats:', playerStats);
  }

  function calculateConversionRate(goals, penalties) {
    if (penalties === 0) return 0;
    return Math.round((goals / penalties) * 100);
  }

  function calculateSavePercentage(saves, faced) {
    if (faced === 0) return 0;
    return Math.round((saves / faced) * 100);
  }

  // ========== Result Determination ==========
  function determinePlayerResult(matchResult, finalScores) {
    const myFinalScore = playerStats.myStats.goalsScored;
    const opponentFinalScore = playerStats.opponentStats.goalsScored;
    console.log(`📊 Score Comparison: Me: ${myFinalScore}, Opponent: ${opponentFinalScore}`);
    
    if (myFinalScore === opponentFinalScore) {
      console.log('🤝 Match tied - equal scores');
      return { yourResult: 'tie', opponentResult: 'tie' };
    }
    
    if (myFinalScore > opponentFinalScore) {
      console.log('🏆 You won');
      return { yourResult: 'winner', opponentResult: 'loser' };
    } else {
      console.log('😔 You lost');
      return { yourResult: 'loser', opponentResult: 'winner' };
    }
  }

  // ========== Result Screen Population ==========
  function populatePlayerPerformance(playerType, stats) {
    // Shooting Stats
    const goalsEl = document.getElementById(`${playerType}-goals`);
    const penaltiesEl = document.getElementById(`${playerType}-penalties`);
    const conversionRateEl = document.getElementById(`${playerType}-conversion-rate`);
    
    if (goalsEl) goalsEl.textContent = stats.goalsScored;
    if (penaltiesEl) penaltiesEl.textContent = stats.penaltiesTaken;
    if (conversionRateEl) conversionRateEl.textContent = calculateConversionRate(stats.goalsScored, stats.penaltiesTaken) + '%';

    // Goalkeeping Stats
    const savesEl = document.getElementById(`${playerType}-saves`);
    const penaltiesFacedEl = document.getElementById(`${playerType}-penalties-faced`);
    const savePercentageEl = document.getElementById(`${playerType}-save-percentage`);
    
    if (savesEl) savesEl.textContent = stats.savesMade;
    if (penaltiesFacedEl) penaltiesFacedEl.textContent = stats.penaltiesFaced;
    if (savePercentageEl) savePercentageEl.textContent = calculateSavePercentage(stats.savesMade, stats.penaltiesFaced) + '%';
    
    console.log(`📊 Updated ${playerType} performance: ${stats.goalsScored}/${stats.penaltiesTaken} goals, ${stats.savesMade}/${stats.penaltiesFaced} saves`);
  }

  function populatePersonalResultScreen(data) {
    console.log('⚽ Populating result screen:', data);
    matchData = data;
    const results = determinePlayerResult(data.result);
    const won = results.yourResult === 'winner';
    updateGameStats(won);

    const final = data.final || {};
    const playerName = playerProfile.name || 'You';
    const opponentPlayerName = opponentName || 'Opponent';
    const myScore = playerStats.myStats.goalsScored;
    const opponentScore = playerStats.opponentStats.goalsScored;

    // Update match header
    const matchFormat = document.getElementById('match-format');
    if (matchFormat) {
      const rounds = final.rounds || 5;
      const suddenDeath = final.suddenDeath ? ' (Sudden Death)' : '';
      matchFormat.textContent = `Penalty Shootout${suddenDeath}`;
    }

    // Update match result banner
    const matchResultBanner = document.getElementById('match-result-banner');
    const resultIcon = document.getElementById('result-icon');
    const winnerAnnouncement = document.getElementById('winner-announcement');
    const matchMargin = document.getElementById('match-margin');
    
    // Remove previous classes
    if (matchResultBanner) {
      matchResultBanner.classList.remove('winner', 'loser', 'tie');
    }

    if (results.yourResult === 'winner') {
      if (matchResultBanner) matchResultBanner.classList.add('winner');
      if (resultIcon) resultIcon.textContent = '🏆';
      if (winnerAnnouncement) winnerAnnouncement.textContent = `${playerName} Won!`;
      if (matchMargin) matchMargin.textContent = `Won ${myScore}-${opponentScore}`;
    } else if (results.yourResult === 'loser') {
      if (matchResultBanner) matchResultBanner.classList.add('loser');
      if (resultIcon) resultIcon.textContent = '😔';
      if (winnerAnnouncement) winnerAnnouncement.textContent = `${opponentPlayerName} Won!`;
      if (matchMargin) matchMargin.textContent = `Lost ${opponentScore}-${myScore}`;
    } else {
      if (matchResultBanner) matchResultBanner.classList.add('tie');
      if (resultIcon) resultIcon.textContent = '🤝';
      if (winnerAnnouncement) winnerAnnouncement.textContent = `Match Tied!`;
      if (matchMargin) matchMargin.textContent = `Both scored ${myScore} goals`;
    }

    // Update player names
    const yourNameDisplay = document.getElementById('your-name-display');
    const opponentNameDisplay = document.getElementById('opponent-name-display');
    if (yourNameDisplay) yourNameDisplay.textContent = playerName;
    if (opponentNameDisplay) opponentNameDisplay.textContent = opponentPlayerName;

    // Populate performance stats
    populatePlayerPerformance('your', playerStats.myStats);
    populatePlayerPerformance('opponent', playerStats.opponentStats);

    // Update match highlights
    updateMatchHighlights(results.yourResult, playerName, opponentPlayerName);

    // Show popup after delay
    setTimeout(() => {
      showPersonalResultPopup();
    }, 1000);
    console.log('Result screen populated');
  }

  function updateMatchHighlights(result, playerName, opponentName) {
    const playerOfMatch = document.getElementById('player-of-match');
    const bestShooting = document.getElementById('best-shooting');
    const bestGoalkeeping = document.getElementById('best-goalkeeping');

    // Player of the Match
    if (playerOfMatch) {
      if (result === 'winner') {
        playerOfMatch.textContent = playerName;
      } else if (result === 'loser') {
        playerOfMatch.textContent = opponentName;
      } else {
        // For tie, give it to better overall performance
        const myTotal = playerStats.myStats.goalsScored + playerStats.myStats.savesMade;
        const oppTotal = playerStats.opponentStats.goalsScored + playerStats.opponentStats.savesMade;
        playerOfMatch.textContent = myTotal >= oppTotal ? playerName : opponentName;
      }
    }

    // Best Shooting Performance
    if (bestShooting) {
      const myConversion = calculateConversionRate(playerStats.myStats.goalsScored, playerStats.myStats.penaltiesTaken);
      const oppConversion = calculateConversionRate(playerStats.opponentStats.goalsScored, playerStats.opponentStats.penaltiesTaken);
      
      if (myConversion >= oppConversion) {
        bestShooting.textContent = `${playerName}: ${playerStats.myStats.goalsScored}/${playerStats.myStats.penaltiesTaken} (${myConversion}%)`;
      } else {
        bestShooting.textContent = `${opponentName}: ${playerStats.opponentStats.goalsScored}/${playerStats.opponentStats.penaltiesTaken} (${oppConversion}%)`;
      }
    }

    // Best Goalkeeping Performance
    if (bestGoalkeeping) {
      const mySaveRate = calculateSavePercentage(playerStats.myStats.savesMade, playerStats.myStats.penaltiesFaced);
      const oppSaveRate = calculateSavePercentage(playerStats.opponentStats.savesMade, playerStats.opponentStats.penaltiesFaced);
      
      if (mySaveRate >= oppSaveRate) {
        bestGoalkeeping.textContent = `${playerName}: ${playerStats.myStats.savesMade}/${playerStats.myStats.penaltiesFaced} (${mySaveRate}%)`;
      } else {
        bestGoalkeeping.textContent = `${opponentName}: ${playerStats.opponentStats.savesMade}/${playerStats.opponentStats.penaltiesFaced} (${oppSaveRate}%)`;
      }
    }
  }

  function showPersonalResultPopup() {
    console.log('⚽ Showing result popup');
    if (!personalResultPopup) return;
    
    const results = determinePlayerResult(matchData.result);
    const playerName = playerProfile.name || 'You';
    const myScore = playerStats.myStats.goalsScored;
    const opponentScore = playerStats.opponentStats.goalsScored;

    // Update popup content
    const personalResultHeading = document.getElementById('personal-result-heading');
    const personalResultMessage = document.getElementById('personal-result-message');
    const personalResultIcon = document.getElementById('personal-result-icon');
    const winnerAnnouncement = document.getElementById('winner-announcement');
    const yourFinalScore = document.getElementById('your-final-score');
    const opponentFinalScore = document.getElementById('opponent-final-score');
    const celebrationContainer = document.querySelector('.celebration-container.personal-result');

    // Update scores in popup
    if (yourFinalScore) yourFinalScore.textContent = myScore;
    if (opponentFinalScore) opponentFinalScore.textContent = opponentScore;

    // Remove previous result classes
    if (celebrationContainer) {
      celebrationContainer.classList.remove('winner-result', 'loser-result', 'tie-result');
    }

    if (results.yourResult === 'winner') {
      if (personalResultHeading) personalResultHeading.textContent = '🏆 You Won!';
      if (personalResultMessage) personalResultMessage.textContent = `${playerName} scored more goals and won!`;
      if (personalResultIcon) personalResultIcon.textContent = '🏆';
      if (winnerAnnouncement) winnerAnnouncement.textContent = `🏆 You Won! (${myScore} > ${opponentScore})`;
      if (celebrationContainer) celebrationContainer.classList.add('winner-result');
    } else if (results.yourResult === 'loser') {
      if (personalResultHeading) personalResultHeading.textContent = '😔 You Lost';
      if (personalResultMessage) personalResultMessage.textContent = `${opponentName} scored more goals.`;
      if (personalResultIcon) personalResultIcon.textContent = '😔';
      if (winnerAnnouncement) winnerAnnouncement.textContent = `😔 You Lost! (${opponentScore} > ${myScore})`;
      if (celebrationContainer) celebrationContainer.classList.add('loser-result');
    } else {
      if (personalResultHeading) personalResultHeading.textContent = '🤝 Match Tied!';
      if (personalResultMessage) personalResultMessage.textContent = `Both scored equally!`;
      if (personalResultIcon) personalResultIcon.textContent = '🤝';
      if (winnerAnnouncement) winnerAnnouncement.textContent = `🤝 Match Tied! (${myScore} = ${opponentScore})`;
      if (celebrationContainer) celebrationContainer.classList.add('tie-result');
    }

    // Update quick stats
    const quickGoals = document.getElementById('quick-goals');
    const quickPenalties = document.getElementById('quick-penalties');
    const quickSaves = document.getElementById('quick-saves');
    if (quickGoals) quickGoals.textContent = playerStats.myStats.goalsScored;
    if (quickPenalties) quickPenalties.textContent = playerStats.myStats.penaltiesTaken;
    if (quickSaves) quickSaves.textContent = playerStats.myStats.savesMade;

    console.log(`📊 Player shooting: ${playerStats.myStats.goalsScored}/${playerStats.myStats.penaltiesTaken}`);
    console.log(`📊 Player saves: ${playerStats.myStats.savesMade}/${playerStats.myStats.penaltiesFaced}`);

    personalResultPopup.classList.remove('hidden');
    personalResultPopup.classList.add('visible');
    personalResultPopup.style.display = 'flex';
  }

  function hidePersonalResultPopup() {
    if (personalResultPopup) {
      personalResultPopup.classList.add('hidden');
      personalResultPopup.classList.remove('visible');
      personalResultPopup.style.display = 'none';
    }
  }

  // ========== Reset Functions ==========
  function resetPlayerStats() {
    playerStats = {
      myStats: {
        goalsScored: 0,
        penaltiesTaken: 0,
        savesMade: 0,
        penaltiesFaced: 0
      },
      opponentStats: {
        goalsScored: 0,
        penaltiesTaken: 0,
        savesMade: 0,
        penaltiesFaced: 0
      }
    };
    console.log('Player stats reset');
  }

  function closeWebSocketConnection() {
    if (ws && ws.readyState === WebSocket.OPEN) {
      console.log('Closing WebSocket connection');
      ws.close();
    }
    ws = null;
    isConnected = false;
  }

  function resetGameState() {
    console.log('Resetting game state');
    closeWebSocketConnection();
    myId = null;
    gameOver = false;
    myRole = null;
    isFlipper = false;
    myTossSide = null;
    matchData = null;
    opponentName = 'Opponent';
    resetPlayerStats();
    resetHUD();
    if (startScreen) startScreen.classList.remove('hidden');
    if (gameScreen) gameScreen.classList.add('hidden');
    if (resultScreen) resultScreen.classList.add('hidden');
    if (tossScreen) tossScreen.classList.add('hidden');
    hidePersonalResultPopup();
    updateConnectionStatus();
  }

  function initializeGame() {
    console.log('Initializing Football Penalty Shootout game...');
    loadProfile();
    resetHUD();
    resetPlayerStats();
    if (startScreen) {
      startScreen.classList.remove('hidden');
      console.log('Start screen shown');
    }
    if (gameScreen) gameScreen.classList.add('hidden');
    if (resultScreen) resultScreen.classList.add('hidden');
    if (tossScreen) tossScreen.classList.add('hidden');
    hidePersonalResultPopup();
    updateConnectionStatus();
    
    // Initialize with Level 1 by default
    updateGameLevel(1);
    
    console.log('Game initialization complete');
  }

  // ========== WebSocket Connection ==========
  connectButton?.addEventListener('click', () => {
    if (!playerProfile.name.trim()) {
      alert('Please enter your name before connecting.');
      playerNameInput?.focus();
      return;
    }
    if (isConnected || ws) return;
    
    connectionStatus.textContent = 'Connecting...';
    connectButton.disabled = true;
    const url = 'ws://localhost:8080';
    ws = new WebSocket(url);
    
    ws.onopen = () => {
      isConnected = true;
      connectionStatus.textContent = 'Connected! Waiting for opponent...';
      ws.send(JSON.stringify({
        type: 'setPlayerName',
        playerName: playerProfile.name || 'Anonymous Player'
      }));
    };
    
    ws.onmessage = (event) => {
      let data;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }

      switch (data.type) {
        case 'hello':
          connectionStatus.textContent = data.message || 'Connected.';
          if (data.id) myId = data.id;
          console.log('Player ID assigned:', myId);
          break;
          
        case 'status':
          connectionStatus.textContent = data.message || '';
          break;
          
        case 'full':
          alert(data.message || 'Room is full. Try again later.');
          connectionStatus.textContent = 'Room full.';
          connectButton.disabled = false;
          try { ws.close(); } catch {}
          return;
          
        case 'tossStart':
          goToToss();
          break;
          
        case 'tossSideAck':
          if (data.ok) {
            myTossSide = data.yourSide;
            if (tossSideStatus) {
              const waitFor = myTossSide === 'heads' ? 'tails' : 'heads';
              tossSideStatus.textContent = `You chose ${myTossSide}. Waiting for opponent to pick ${waitFor}...`;
            }
            if (chooseHeadsBtn) chooseHeadsBtn.disabled = true;
            if (chooseTailsBtn) chooseTailsBtn.disabled = true;
          } else {
            if (tossSideStatus) tossSideStatus.textContent = data.message || 'Side already taken. Choose the other side.';
          }
          break;
          
        case 'tossSidesLocked':
          tossChooseSide?.classList.add('hidden');
          tossFlip?.classList.remove('hidden');
          isFlipper = !!data.youAreFlipper;
          if (tossFlipStatus) {
            tossFlipStatus.textContent = isFlipper ? 'You will flip the coin.' : 'Opponent will flip the coin.';
          }
          if (flipCoinBtn) flipCoinBtn.disabled = !isFlipper;
          break;
          
        case 'tossResult':
          if (coinEl) {
            coinEl.classList.remove('flip-anim');
            void coinEl.offsetWidth;
            coinEl.classList.add('flip-anim');
            setTimeout(() => {
              coinEl.style.transform = data.outcome === 'heads' ? 'rotateY(0deg)' : 'rotateY(180deg)';
            }, 1100);
          }
          if (tossFlipStatus) {
            tossFlipStatus.textContent = `Result: ${String(data.outcome).toUpperCase()}`;
            if (data.winnerId !== myId) {
              tossFlipStatus.textContent += '. Waiting for toss winner to choose...';
            }
          }
          const winnerSide = data.winnerSide || data.outcome;
          if (data.winnerId === myId) {
            tossFlip?.classList.add('hidden');
            tossWinnerChoose?.classList.remove('hidden');
            if (tossWinnerText) {
              tossWinnerText.textContent = `You won the toss (picked ${winnerSide})! Choose to shoot first or goalkeep first.`;
            }
          }
          break;
          
        case 'rolesAssigned':
          myRole = data.yourRole;
          if (roleInfo) roleInfo.textContent = `You are ${myRole}.`;
          console.log('Role assigned:', myRole, 'Round:', data.round);
          goToGame();
          setStatus(`Round ${data.round} - Select your zone${maxSelections > 1 ? 's' : ''}!`);
          enableControls(true);
          updateRoleControls();
          break;
          
        case 'update':
          if (scoreInfo) scoreInfo.textContent = `Score: ${data.score1} - ${data.score2}`;
          if (roundInfo) {
            const roundText = data.suddenDeath ? `Sudden Death - Round ${data.round}` : `Round: ${data.round} / ${data.maxRounds}`;
            roundInfo.textContent = roundText;
          }
          const currentShooterText = data.currentShooter === myId ? 'You are shooting' : 'Opponent is shooting';
          setStatus(currentShooterText);
          if (!gameOver) {
            enableControls(true);
            updateRoleControls();
          }
          break;
          
        case 'penaltyResult':
          // Handle personalized messages for multi-zone selection
          if (data.personalMessage) {
            if (data.outcome === 'save') {
              if (myRole === 'goalkeeping') {
                setStatus(data.personalMessage, 'success'); // You saved - green
              } else {
                setStatus(data.personalMessage, 'danger'); // You missed shot - red
              }
            } else { // goal
              if (myRole === 'shooting') {
                setStatus(data.personalMessage, 'success'); // You scored - green
              } else {
                setStatus(data.personalMessage, 'danger'); // You missed save - red
              }
            }
          } else {
            // Fallback to old messages
            if (data.outcome === 'save') {
              setStatus(`SAVE! Goalkeeper covered the zone${maxSelections > 1 ? 's' : ''}.`, 'warning');
            } else {
              setStatus(`GOAL! Shot found an open zone.`, 'success');
            }
          }

          showPenaltyResult(
            data.goalkeeperChoice,
            data.shooterChoice,
            data.isGoal,
            data.overlappingZones || []
          );
          updatePlayerStats(data);
          enableControls(false);
          
          // Show message for longer duration for better impact
          setTimeout(() => {
            resetGoalZones();
            if (!gameOver) {
              enableControls(true);
              updateRoleControls();
            }
          }, 5000);
          break;
          
        case 'matchOver':
          console.log('Match over received:', data);
          gameOver = true;
          enableControls(false);
          if (data.playerNames) {
            const myPlayerKey = myId === 1 ? 'player1' : 'player2';
            const opponentKey = myId === 1 ? 'player2' : 'player1';
            opponentName = data.playerNames[opponentKey] || 'Opponent';
          }
          closeWebSocketConnection();
          goToResult(data);
          console.log('Match ended. Connection closed.');
          break;
          
        case 'reset':
          alert(data.message || 'Opponent disconnected.');
          resetGameState();
          goToStart();
          break;
          
        case 'error':
          setStatus(data.message || 'Server error.', 'danger');
          break;
      }
    };
    
    ws.onclose = () => {
      isConnected = false;
      if (!gameOver) {
        connectionStatus.textContent = 'Disconnected. Please reconnect.';
      }
      enableControls(false);
      updateConnectionStatus();
      ws = null;
    };
    
    ws.onerror = () => {
      connectionStatus.textContent = 'Connection failed. Is the server running?';
      enableControls(false);
      updateConnectionStatus();
    };
  });

  // ========== Toss Event Handlers ==========
  chooseHeadsBtn?.addEventListener('click', () => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'tossChooseSide', side: 'heads' }));
    }
  });

  chooseTailsBtn?.addEventListener('click', () => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'tossChooseSide', side: 'tails' }));
    }
  });

  flipCoinBtn?.addEventListener('click', () => {
    if (ws?.readyState === WebSocket.OPEN && isFlipper) {
      flipCoinBtn.disabled = true;
      if (tossFlipStatus) tossFlipStatus.textContent = 'Flipping...';
      ws.send(JSON.stringify({ type: 'tossFlip' }));
    }
  });

  chooseShootFirstBtn?.addEventListener('click', () => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'tossChooseRole', role: 'shootFirst' }));
    }
  });

  chooseGoalkeepFirstBtn?.addEventListener('click', () => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'tossChooseRole', role: 'goalkeepFirst' }));
    }
  });

  // ========== NEW: Level Selection Event Handlers ==========
  levelOptions.forEach(option => {
    option.addEventListener('click', () => {
      // Remove selected class from all options
      levelOptions.forEach(opt => opt.classList.remove('selected'));
      
      // Add selected class to clicked option
      option.classList.add('selected');
      
      // Update game level
      const level = parseInt(option.dataset.level);
      updateGameLevel(level);
      
      // Adjust current selections if any exceed new limit
      if (selectedKeeperZones.length > maxSelections) {
        selectedKeeperZones = selectedKeeperZones.slice(0, maxSelections);
        // Update button states
        keeperButtons.forEach(btn => {
          const choice = btn.dataset.choice;
          if (!selectedKeeperZones.includes(choice)) {
            btn.classList.remove('selected');
          }
        });
      }
      if (selectedShooterZones.length > maxSelections) {
        selectedShooterZones = selectedShooterZones.slice(0, maxSelections);
        // Update button states
        shooterButtons.forEach(btn => {
          const choice = btn.dataset.choice;
          if (!selectedShooterZones.includes(choice)) {
            btn.classList.remove('selected');
          }
        });
      }
      
      updateSelectionCounters();
      
      // Update confirm button visibility
      if (selectedKeeperZones.length === maxSelections) {
        confirmKeeperBtn?.classList.remove('hidden');
      } else {
        confirmKeeperBtn?.classList.add('hidden');
      }
      
      if (selectedShooterZones.length === maxSelections) {
        confirmShooterBtn?.classList.remove('hidden');
      } else {
        confirmShooterBtn?.classList.add('hidden');
      }
    });
  });

  // ========== NEW: Multi-Selection Game Choice Event Handlers ==========
  keeperButtons.forEach(button => {
    button.addEventListener('click', () => {
      if (!ws || ws.readyState !== WebSocket.OPEN || gameOver || myRole !== 'goalkeeping') return;
      const choice = button.dataset.choice;
      const validChoices = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'];
      if (!validChoices.includes(choice)) return;
      handleKeeperSelection(button, choice);
    });
  });

  shooterButtons.forEach(button => {
    button.addEventListener('click', () => {
      if (!ws || ws.readyState !== WebSocket.OPEN || gameOver || myRole !== 'shooting') return;
      const choice = button.dataset.choice;
      const validChoices = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'];
      if (!validChoices.includes(choice)) return;
      handleShooterSelection(button, choice);
    });
  });

  // Confirm button event handlers - Updated to send maxSelections
  confirmKeeperBtn?.addEventListener('click', () => {
    if (!ws || ws.readyState !== WebSocket.OPEN || gameOver || myRole !== 'goalkeeping') return;
    if (selectedKeeperZones.length !== maxSelections) return;
    
    ws.send(JSON.stringify({
      type: 'choice',
      value: selectedKeeperZones,
      role: 'goalkeeper',
      maxSelections: maxSelections
    }));
    
    setStatus(`Defense zone${maxSelections > 1 ? 's' : ''} selected! Waiting for shooter...`, 'warning');
    enableKeeperControls(false);
    confirmKeeperBtn.classList.add('hidden');
  });

  confirmShooterBtn?.addEventListener('click', () => {
    if (!ws || ws.readyState !== WebSocket.OPEN || gameOver || myRole !== 'shooting') return;
    if (selectedShooterZones.length !== maxSelections) return;
    
    ws.send(JSON.stringify({
      type: 'choice',
      value: selectedShooterZones,
      role: 'shooter',
      maxSelections: maxSelections
    }));
    
    setStatus(`Target zone${maxSelections > 1 ? 's' : ''} selected! Waiting for goalkeeper...`, 'warning');
    enableShooterControls(false);
    confirmShooterBtn.classList.add('hidden');
  });

  // ========== Result Popup Event Handlers ==========
  personalResultOk?.addEventListener('click', () => {
    hidePersonalResultPopup();
  });

  personalResultPopup?.addEventListener('click', (e) => {
    if (e.target === personalResultPopup) {
      hidePersonalResultPopup();
    }
  });

  playAgainButton?.addEventListener('click', () => {
    console.log('Play again clicked - resetting for new match');
    resetGameState();
    goToStart();
  });

  exitButton?.addEventListener('click', () => {
    console.log('Exit button clicked - returning to home screen');
    resetGameState();
    goToStart();
  });

  // ========== Initialize Game ==========
  setTimeout(() => {
    initializeGame();
  }, 100);

  console.log('⚽ Football Penalty Shootout Game setup complete');
  console.log('🥅 Features: Realistic penalty mechanics, Personalized messages, Real-time multiplayer');
  console.log('🎯 NEW: Level-based Selection System - Level 1 (1 zone) or Level 2 (2 zones)');
});
