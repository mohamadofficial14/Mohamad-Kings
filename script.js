let selectedSquare = null;
let currentTurn = 'orange';
let gameActive = true;

// Keep track of board states for repetition
let moveHistory = [];

const orangeTeam = ['👑', '🛡️', '🕌', '🏎️', '🐎', '🏇', '💎', '🤡'];
const brownTeam  = ['🤴', '💂', '🕍', '🚙', '🦄', '🏇', '💠', '🧌'];

// Initial Game Setup
let gameState = Array(10).fill(null).map(() => Array(10).fill(' '));
gameState[0] = ['🚙', '🧌', ' ', '🕍', '🤴', '🦄', ' ', '🧌', ' ', '🚙'];
gameState[1] = Array(10).fill('💂');
gameState[9] = ['🏎️', '🤡', ' ', '🕌', '👑', '🐎', ' ', '🤡', ' ', '🏎️'];
gameState[8] = Array(10).fill('🛡️');

// --- HELPER LOGIC ---
function getRandomELO() {
    return Math.floor(Math.random() * (15 - 5 + 1)) + 5;
}

function botSpeak(message) {
    const speech = new SpeechSynthesisUtterance(message);
    const voices = window.speechSynthesis.getVoices();
    let britishVoice = voices.find(v => v.lang === 'en-GB' && v.name.includes('Male'));
    if (!britishVoice) {
        britishVoice = voices.find(v => v.lang === 'en-GB');
    }
    if (britishVoice) {
        speech.voice = britishVoice;
    }
    speech.pitch = 0.8; 
    speech.rate = 1.0;  
    window.speechSynthesis.speak(speech);
}

// Check if only kings are left
function checkInsufficientMaterial() {
    let pieceCount = 0;
    for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
            if (gameState[r][c] !== ' ') {
                pieceCount++;
            }
        }
    }

    // If only 2 pieces are left, they must be the kings
    if (pieceCount === 2) {
        gameActive = false;
        const statusDisplay = document.getElementById('status');
        statusDisplay.innerText = "This is a draw!";
        statusDisplay.style.color = "yellow";
        botSpeak("Draw! We can't checkmate with these measly pieces.");
        return true;
    }
    return false;
}

function isPathClearOnBoard(board, fR, fC, tR, tC) {
    const stepR = Math.sign(tR - fR);
    const stepC = Math.sign(tC - fC);

    let r = fR + stepR;
    let c = fC + stepC;

    while (r !== tR || c !== tC) {
        if (board[r][c] !== ' ') {
            return false;
        }
        r += stepR;
        c += stepC;
    }

    return true;
}

function isPathClear(fR, fC, tR, tC) {
    return isPathClearOnBoard(gameState, fR, fC, tR, tC);
}

function findKing(board, teamColor) {
    const kingSymbol = teamColor === 'orange' ? '👑' : '🤴';
    for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
            if (board[r][c] === kingSymbol) {
                return { row: r, col: c };
            }
        }
    }
    return null;
}

function isValidMoveOnBoard(board, turnColor, fR, fC, tR, tC) {
    const piece = board[fR][fC];
    const target = board[tR][tC];
    const dr = Math.abs(tR - fR);
    const dc = Math.abs(tC - fC);

    const friendlyTeam = turnColor === 'orange' ? orangeTeam : brownTeam;
    if (!friendlyTeam.includes(piece)) return false;
    if (friendlyTeam.includes(target)) return false;
    if (fR === tR && fC === tC) return false;

    // Jesters: L-shape knight move, can jump over pieces
    if (piece === '🤡' || piece === '🧌') {
        return (dr === 2 && dc === 1) || (dr === 1 && dc === 2);
    }

    if (piece === '🛡️' || piece === '💂') return dc === 0 && dr === 1;

    // Kings and Cars: up to 2 squares orthogonally (row/col) or diagonally (dr === dc)
    if (piece === '👑' || piece === '🤴' || piece === '🏎️' || piece === '🚙') {
        const isOrthoOrDiag = (dr === 0 || dc === 0 || dr === dc);
        if (dr <= 2 && dc <= 2 && isOrthoOrDiag) {
            return isPathClearOnBoard(board, fR, fC, tR, tC);
        }
        return false;
    }

    if (piece === '🕌' || piece === '🕍') {
        if ((dr <= 5 && dc === 0) || (dr === 0 && dc <= 5)) {
            return isPathClearOnBoard(board, fR, fC, tR, tC);
        }
        return false;
    }

    if (piece === '🐎' || piece === '🦄') return (dr <= 1 && dc <= 1);
    
    return false;
}

function isKingInCheckOnBoard(board, kingTeamColor) {
    const kingPos = findKing(board, kingTeamColor);
    if (!kingPos) return false;

    const attackerColor = kingTeamColor === 'orange' ? 'brown' : 'orange';
    for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
            if (isValidMoveOnBoard(board, attackerColor, r, c, kingPos.row, kingPos.col)) {
                return true;
            }
        }
    }
    return false;
}

function getAllLegalMoves(board, teamColor) {
    const moves = [];
    for (let fR = 0; fR < 10; fR++) {
        for (let fC = 0; fC < 10; fC++) {
            for (let tR = 0; tR < 10; tR++) {
                for (let tC = 0; tC < 10; tC++) {
                    if (isValidMoveOnBoard(board, teamColor, fR, fC, tR, tC)) {
                        moves.push({ fR, fC, tR, tC });
                    }
                }
            }
        }
    }
    return moves;
}

function wouldMoveLeaveKingSafe(board, teamColor, move) {
    const nextBoard = board.map(row => [...row]);
    nextBoard[move.tR][move.tC] = nextBoard[move.fR][move.fC];
    nextBoard[move.fR][move.fC] = ' ';
    return !isKingInCheckOnBoard(nextBoard, teamColor);
}

function checkMateOrNoSafeMoves(board, defendingTeamColor) {
    const legalMoves = getAllLegalMoves(board, defendingTeamColor);
    if (legalMoves.length === 0) return true;
    return !legalMoves.some(move => wouldMoveLeaveKingSafe(board, defendingTeamColor, move));
}

// --- RESIGN BUTTON ---
document.getElementById('resign-btn').onclick = () => {
    if (!gameActive) return;
    gameActive = false;
    
    // Find the orange king and change him to a white flag
    for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
            if (gameState[r][c] === '👑') {
                gameState[r][c] = '🏳️';
            }
        }
    }
    
    // Update visual board state
    drawBoard();

    const statusDisplay = document.getElementById('status');
    statusDisplay.innerText = "Brown won by: Abdication";
    statusDisplay.style.color = "red";
};

function drawBoard() {
    const boardElement = document.getElementById('game-board');
    boardElement.innerHTML = '';
    gameState.forEach((row, r) => {
        row.forEach((piece, c) => {
            const square = document.createElement('div');
            square.className = `square ${(r + c) % 2 === 0 ? 'orange-sq' : 'brown-sq'}`;
            square.innerText = piece;
            if (selectedSquare && selectedSquare.row === r && selectedSquare.col === c) {
                square.style.backgroundColor = "yellow"; 
            }
            square.onclick = () => handleSquareClick(r, c);
            boardElement.appendChild(square);
        });
    });
}

function checkRepetition() {
    const currentState = JSON.stringify(gameState);
    moveHistory.push(currentState);
    const count = moveHistory.filter(s => s === currentState).length;
    
    if (count >= 3) {
        gameActive = false;
        const statusDisplay = document.getElementById('status');
        statusDisplay.innerText = "Draw: by Repetition";
        statusDisplay.style.color = "red";
    }
}

function handleSquareClick(row, col) {
    if (!gameActive) return;
    const piece = gameState[row][col];
    
    if (!selectedSquare) {
        if (piece === ' ') return;
        if (currentTurn === 'orange' && !orangeTeam.includes(piece)) return;
        if (currentTurn === 'brown' && !brownTeam.includes(piece)) return;
        selectedSquare = { row, col };
        drawBoard();
    } else {
        if (isValidMove(selectedSquare.row, selectedSquare.col, row, col)) {
            executeMove(row, col);
        } else {
            selectedSquare = null;
            drawBoard();
        }
    }
}

function isValidMove(fR, fC, tR, tC) {
    return isValidMoveOnBoard(gameState, currentTurn, fR, fC, tR, tC);
}

function executeMove(row, col) {
    const fromRow = selectedSquare.row;
    const fromCol = selectedSquare.col;
    const movingPiece = gameState[fromRow][fromCol];
    const pieceOnTarget = gameState[row][col];
    const statusDisplay = document.getElementById('status');

    if (pieceOnTarget === '👑' || pieceOnTarget === '🤴') {
       gameActive = false;
       const eloChange = getRandomELO();
       
       if (currentTurn === 'brown') {
           statusDisplay.innerText = `Brown dethroned you!`;
           statusDisplay.style.color = "red";
           botSpeak("I say, I do love making your king go boom. Absolute rubbish play from you.");
           setTimeout(() => botSpeak("You make losing look so good!"), 3500);

           for (let r = 0; r < 10; r++) {
               for (let c = 0; c < 10; c++) {
                   if (orangeTeam.includes(gameState[r][c])) {
                       gameState[r][c] = ' ';
                   }
               }
           }
       } else {
           statusDisplay.innerText = `You won! By king capture`;
           statusDisplay.style.color = "orange";
           
           for (let r = 0; r < 10; r++) {
               for (let c = 0; c < 10; c++) {
                   if (brownTeam.includes(gameState[r][c])) {
                       gameState[r][c] = ' ';
                   }
               }
           }
       }
    }

    gameState[row][col] = movingPiece;
    gameState[fromRow][fromCol] = ' ';
    
    // Check for draw by insufficient material
    if (gameActive) {
        checkInsufficientMaterial();
    }

    if (gameActive) {
        checkRepetition();
    }
    
    if (gameActive) {
        const nextTurn = (currentTurn === 'orange') ? 'brown' : 'orange';
        const isCheckmated = checkMateOrNoSafeMoves(gameState, nextTurn);
        const inCheck = isKingInCheckOnBoard(gameState, nextTurn);

        if (isCheckmated) {
            gameActive = false;
            if (nextTurn === 'orange') {
                statusDisplay.innerText = "Checkmate! Brown wins (no safe moves for Orange King).";
                statusDisplay.style.color = "red";
                botSpeak("Checkmate! Nowhere left to run, your majesty.");
            } else {
                statusDisplay.innerText = "Checkmate! You win (no safe moves for Brown King).";
                statusDisplay.style.color = "orange";
            }
        } else {
            currentTurn = nextTurn;
            if (inCheck) {
                statusDisplay.innerText = currentTurn === 'orange'
                    ? "CHECK! Orange King is in danger — your turn!"
                    : "CHECK! Brown King is in danger — Brown is thinking...";
                statusDisplay.style.color = "yellow";
                if (currentTurn === 'brown') {
                    botSpeak("Check! Mind your crown.");
                }
            } else {
                statusDisplay.innerText = currentTurn === 'orange' ? "Orange's Turn" : "Brown is thinking...";
                statusDisplay.style.color = "";
            }
        }
    }
    
    selectedSquare = null;
    drawBoard();

    if (gameActive && currentTurn === 'brown') {
        setTimeout(makeSmartAIMove, 600); 
    }
}

function makeSmartAIMove() {
    let possibleMoves = [];
    
    for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 10; c++) {
            if (brownTeam.includes(gameState[r][c])) {
                for (let tr = 0; tr < 10; tr++) {
                    for (let tc = 0; tc < 10; tc++) {
                        if (isValidMove(r, c, tr, tc)) {
                            let score = 0;
                            const targetPiece = gameState[tr][tc];
                            
                            if (targetPiece === '👑') score = 1000;
                            else if (orangeTeam.includes(targetPiece)) score = 10;
                            
                            possibleMoves.push({fR: r, fC: c, tR: tr, tC: tc, score: score});
                        }
                    }
                }
            }
        }
    }

    if (possibleMoves.length > 0) {
        const maxScore = Math.max(...possibleMoves.map(m => m.score));
        const bestMoves = possibleMoves.filter(m => m.score === maxScore);
        const chosenMove = bestMoves[Math.floor(Math.random() * bestMoves.length)];

        selectedSquare = { row: chosenMove.fR, col: chosenMove.fC };
        executeMove(chosenMove.tR, chosenMove.tC);
    }
}

window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices();
};

drawBoard();
