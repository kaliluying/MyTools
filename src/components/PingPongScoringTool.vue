<template>
  <div class="container" :class="{ fullscreen: isFullscreen }">
    <h1 class="title">🏓 乒乓球计分器</h1>

    <div class="game-info">
      <div class="match-info">
        <span>比赛模式：</span>
        <select v-model="matchMode" @change="changeMatchMode">
          <option value="3">3局2胜</option>
          <option value="5">5局3胜</option>
          <option value="7">7局4胜</option>
        </select>
      </div>
      <div class="match-info">
        <span>当前局数：</span>
        <span>第{{ gameNumber }}局</span>
      </div>
    </div>

    <div class="game-status" :class="{ 'winner-announced': gameWon || matchWon }">
      {{ gameStatusText }}
    </div>

    <!-- 小比分显示 -->
    <div class="scoreboard new-scoreboard">
      <div class="player-section" :class="{
        winner: gameWon && player1Score > player2Score,
        serving: !gameWon && currentServer === 1
      }">
        <div class="player-name">
          <input type="text" v-model="player1Name"
            style="background: transparent; border: none; text-align: center; font-size: 1em; font-weight: bold; width: 100%; color: inherit;">
        </div>
        <div class="score-display">{{ player1Score }}</div>
        <div class="score-buttons">
          <button class="score-btn add-btn" @click="addScore(1)">+1</button>
          <button class="score-btn subtract-btn" @click="subtractScore(1)">-1</button>
        </div>
        <div class="serving-indicator" v-show="!gameWon && currentServer === 1">发球</div>
      </div>

      <div class="big-score-section center-big-score">
        <div class="big-score-display">
          <div class="big-score-item">
            <span class="big-score-name">{{ player1Name }}</span>
            <span class="big-score-value">{{ bigScore1 }}</span>
          </div>
          <div class="big-score-separator">:</div>
          <div class="big-score-item">
            <span class="big-score-name">{{ player2Name }}</span>
            <span class="big-score-value">{{ bigScore2 }}</span>
          </div>
        </div>
      </div>

      <div class="player-section" :class="{
        winner: gameWon && player2Score > player1Score,
        serving: !gameWon && currentServer === 2
      }">
        <div class="player-name">
          <input type="text" v-model="player2Name"
            style="background: transparent; border: none; text-align: center; font-size: 1em; font-weight: bold; width: 100%; color: inherit;">
        </div>
        <div class="score-display">{{ player2Score }}</div>
        <div class="score-buttons">
          <button class="score-btn add-btn" @click="addScore(2)">+1</button>
          <button class="score-btn subtract-btn" @click="subtractScore(2)">-1</button>
        </div>
        <div class="serving-indicator" v-show="!gameWon && currentServer === 2">发球</div>
      </div>
    </div>

    <div class="controls">
      <button class="control-btn reset-btn" @click="resetGame">重置当前局</button>
      <button class="control-btn new-game-btn" @click="nextGame" v-show="gameWon && !matchWon">
        开始下一局
      </button>
      <button class="control-btn new-game-btn" @click="newMatch">新比赛</button>
      <button class="control-btn new-game-btn" @click="toggleFullscreen">
        {{ isFullscreen ? '退出全屏' : '全屏显示' }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'

// 响应式数据
const player1Score = ref(0)
const player2Score = ref(0)
const gameNumber = ref(1)
const currentServer = ref(1) // 1 for player1, 2 for player2
const gameWon = ref(false)
const totalPoints = ref(0)
const bigScore1 = ref(0)
const bigScore2 = ref(0)
const matchMode = ref(3) // 3局2胜, 5局3胜, 7局4胜
const matchWon = ref(false)
const winThreshold = ref(2) // 需要赢的局数
const player1Name = ref('选手1')
const player2Name = ref('选手2')
const isFullscreen = ref(false)

// 计算属性
const gameStatusText = computed(() => {
  if (matchWon.value) {
    if (bigScore1.value > bigScore2.value) {
      return `🏆 ${player1Name.value} 以 ${bigScore1.value}:${bigScore2.value} 赢得比赛！`
    } else {
      return `🏆 ${player2Name.value} 以 ${bigScore2.value}:${bigScore1.value} 赢得比赛！`
    }
  } else if (gameWon.value) {
    if (player1Score.value > player2Score.value) {
      return `🎉 ${player1Name.value} 赢得第${gameNumber.value}局！小比分：${player1Score.value}:${player2Score.value}`
    } else {
      return `🎉 ${player2Name.value} 赢得第${gameNumber.value}局！小比分：${player2Score.value}:${player1Score.value}`
    }
  } else {
    return `第${gameNumber.value}局比赛进行中`
  }
})

// 初始化游戏
const initGame = () => {
  player1Score.value = 0
  player2Score.value = 0
  gameWon.value = false
  totalPoints.value = 0
  currentServer.value = 1
}

// 初始化整个比赛
const initMatch = () => {
  gameNumber.value = 1
  bigScore1.value = 0
  bigScore2.value = 0
  matchWon.value = false
  initGame()
}

// 切换比赛模式
const changeMatchMode = () => {
  winThreshold.value = Math.ceil(matchMode.value / 2)
  initMatch()
}

// 检查是否需要交换发球权
const checkServiceChange = () => {
  // 10平后，每得1分交换发球权
  if (player1Score.value >= 10 && player2Score.value >= 10) {
    currentServer.value = currentServer.value === 1 ? 2 : 1
  } else {
    // 正常情况下每得2分交换发球权
    if (totalPoints.value % 2 === 0) {
      currentServer.value = currentServer.value === 1 ? 2 : 1
    }
  }
}

// 检查游戏是否结束
const checkGameEnd = () => {
  // 11分制，领先2分获胜
  if (player1Score.value >= 11 && player1Score.value - player2Score.value >= 2) {
    gameWon.value = true
    bigScore1.value++
    checkMatchEnd()
    return true
  }
  if (player2Score.value >= 11 && player2Score.value - player1Score.value >= 2) {
    gameWon.value = true
    bigScore2.value++
    checkMatchEnd()
    return true
  }
  return false
}

// 检查整个比赛是否结束
const checkMatchEnd = () => {
  if (bigScore1.value >= winThreshold.value || bigScore2.value >= winThreshold.value) {
    matchWon.value = true
  }
}

// 加分
const addScore = (player: number) => {
  if (gameWon.value || matchWon.value) return

  if (player === 1) {
    player1Score.value++
  } else {
    player2Score.value++
  }

  totalPoints.value++

  // 检查游戏是否结束
  if (checkGameEnd()) {
    return
  }

  // 检查是否需要交换发球权
  checkServiceChange()
}

// 减分
const subtractScore = (player: number) => {
  if (player === 1 && player1Score.value > 0) {
    player1Score.value--
    totalPoints.value--
  } else if (player === 2 && player2Score.value > 0) {
    player2Score.value--
    totalPoints.value--
  }

  // 重新检查游戏状态
  gameWon.value = false

  // 重新计算发球权
  recalculateServing()
}

// 重新计算发球权
const recalculateServing = () => {
  if (player1Score.value >= 10 && player2Score.value >= 10) {
    // 10平后，根据总分数奇偶性决定发球权
    currentServer.value = (totalPoints.value % 2 === 0) ? 1 : 2
  } else {
    // 正常情况下，每2分交换一次发球权
    currentServer.value = Math.floor(totalPoints.value / 2) % 2 === 0 ? 1 : 2
  }
}

// 重置当前局
const resetGame = () => {
  // 如果当前局已经结束，需要恢复大比分
  if (gameWon.value && !matchWon.value) {
    if (player1Score.value > player2Score.value) {
      bigScore1.value--
    } else {
      bigScore2.value--
    }
  }
  gameWon.value = false
  matchWon.value = false
  initGame()
}

// 开始下一局
const nextGame = () => {
  if (gameWon.value && !matchWon.value) {
    gameNumber.value++
    initGame()
  }
}

// 新比赛
const newMatch = () => {
  initMatch()
}

// 全屏切换
const toggleFullscreen = () => {
  const elem = document.querySelector('.container') as HTMLElement
  if (!document.fullscreenElement) {
    elem.requestFullscreen()
    isFullscreen.value = true
  } else {
    document.exitFullscreen()
    isFullscreen.value = false
  }
}

// 监听全屏变化
const handleFullscreenChange = () => {
  isFullscreen.value = !!document.fullscreenElement
}

// 生命周期
onMounted(() => {
  initMatch()
  document.addEventListener('fullscreenchange', handleFullscreenChange)
})

onUnmounted(() => {
  document.removeEventListener('fullscreenchange', handleFullscreenChange)
})
</script>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

.container {
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(30px) saturate(180%);
  -webkit-backdrop-filter: blur(30px) saturate(180%);
  border-radius: 24px;
  box-shadow:
    0 8px 32px rgba(31, 38, 135, 0.15),
    0 2px 8px rgba(0, 0, 0, 0.1);
  padding: 40px;
  width: 100%;
  border: 1px solid rgba(255, 255, 255, 0.18);
}

.container.fullscreen {
  width: 100vw;
  height: 100vh;
  max-width: 100vw;
  max-height: 100vh;
  border-radius: 0;
  box-shadow: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  font-size: 1.5em;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(40px) saturate(200%);
  -webkit-backdrop-filter: blur(40px) saturate(200%);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.title {
  text-align: center;
  color: #2d3748;
  margin-bottom: 30px;
  font-size: 2.8em;
  font-weight: 700;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  letter-spacing: -0.02em;
}

.container.fullscreen .title {
  display: none;
}

.game-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 30px;
  padding: 20px;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(15px) saturate(150%);
  -webkit-backdrop-filter: blur(15px) saturate(150%);
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow: 0 4px 12px rgba(31, 38, 135, 0.1);
}

.match-info {
  display: flex;
  gap: 20px;
  align-items: center;
}

.match-info span {
  font-weight: bold;
  color: #4a5568;
}

.match-info select {
  padding: 8px 16px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.8);
  backdrop-filter: blur(10px) saturate(150%);
  -webkit-backdrop-filter: blur(10px) saturate(150%);
  font-weight: 600;
  color: #4a5568;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 2px 4px rgba(31, 38, 135, 0.1);
}

.match-info select:focus {
  outline: none;
  border-color: #4299e1;
  box-shadow: 0 0 0 3px rgba(66, 153, 225, 0.1);
  transform: translateY(-1px);
}

.big-score-section {
  background: #f7fafc;
  border-radius: 15px;
  padding: 25px;
  margin-bottom: 20px;
  border: 2px solid #e2e8f0;
}

.big-score-section h3 {
  text-align: center;
  margin-bottom: 20px;
  color: #2d3748;
  font-size: 1.3em;
}

.big-score-display {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 30px;
}

.big-score-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.big-score-name {
  font-size: 1.1em;
  font-weight: bold;
  color: #4a5568;
}

.big-score-value {
  font-size: 3em;
  font-weight: bold;
  color: #2b6cb0;
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.1);
}

.big-score-separator {
  font-size: 2.5em;
  font-weight: bold;
  color: #4a5568;
}

.small-score-section {
  text-align: center;
  margin-bottom: 15px;
}

.small-score-section h3 {
  color: #2d3748;
  font-size: 1.3em;
  margin: 0;
}

.scoreboard {
  margin-bottom: 30px;
}

.new-scoreboard {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 40px;
}

.center-big-score {
  min-width: 200px;
  max-width: 240px;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px) saturate(150%);
  -webkit-backdrop-filter: blur(20px) saturate(150%);
  border-radius: 20px;
  padding: 20px 25px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  box-shadow: 0 8px 25px rgba(31, 38, 135, 0.1);
}

.center-big-score .big-score-display {
  gap: 10px;
}

.center-big-score .big-score-value {
  font-size: 3em;
  color: #2b6cb0;
}

.center-big-score .big-score-separator {
  font-size: 1.8em;
}

.center-big-score .big-score-name {
  font-size: 1em;
}

.center-big-score h3 {
  display: none;
}

.score-display {
  font-size: 7em;
  font-weight: bold;
  color: #2b6cb0;
  margin-bottom: 20px;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.1);
}

.player-section {
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px) saturate(150%);
  -webkit-backdrop-filter: blur(20px) saturate(150%);
  border-radius: 20px;
  padding: 30px;
  text-align: center;
  position: relative;
  transition: all 0.3s ease;
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow: 0 8px 25px rgba(31, 38, 135, 0.1);
}

.player-section.winner {
  background: linear-gradient(135deg, rgba(72, 187, 120, 0.8), rgba(56, 161, 105, 0.8));
  backdrop-filter: blur(25px) saturate(200%);
  -webkit-backdrop-filter: blur(25px) saturate(200%);
  color: white;
  transform: scale(1.05);
  box-shadow: 0 15px 35px rgba(72, 187, 120, 0.3);
  border: 1px solid rgba(255, 255, 255, 0.3);
}

.player-section.serving {
  border: 2px solid rgba(246, 173, 85, 0.6);
  background: rgba(254, 245, 231, 0.7);
  backdrop-filter: blur(25px) saturate(150%);
  -webkit-backdrop-filter: blur(25px) saturate(150%);
  box-shadow: 0 12px 30px rgba(246, 173, 85, 0.2);
  transform: translateY(-2px);
}

.player-name {
  font-size: 1.8em;
  font-weight: bold;
  margin-bottom: 15px;
  color: #2d3748;
}

.player-section.winner .player-name {
  color: white;
}

.player-section.winner .score-display {
  color: white;
}

.score-buttons {
  display: flex;
  gap: 10px;
  justify-content: center;
  margin-bottom: 15px;
}

.score-btn {
  padding: 14px 24px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 12px;
  font-size: 1.1em;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  min-width: 90px;
  box-shadow: 0 4px 12px rgba(31, 38, 135, 0.2);
  position: relative;
  overflow: hidden;
  backdrop-filter: blur(10px) saturate(150%);
  -webkit-backdrop-filter: blur(10px) saturate(150%);
}

.add-btn {
  background: rgba(72, 187, 120, 0.8);
  color: white;
}

.add-btn:hover {
  background: rgba(56, 161, 105, 0.9);
  transform: translateY(-3px);
  box-shadow: 0 8px 20px rgba(72, 187, 120, 0.4);
}

.subtract-btn {
  background: rgba(245, 101, 101, 0.8);
  color: white;
}

.subtract-btn:hover {
  background: rgba(229, 62, 62, 0.9);
  transform: translateY(-3px);
  box-shadow: 0 8px 20px rgba(245, 101, 101, 0.4);
}

.serving-indicator {
  position: absolute;
  top: 12px;
  right: 12px;
  background: rgba(246, 173, 85, 0.8);
  backdrop-filter: blur(10px) saturate(150%);
  -webkit-backdrop-filter: blur(10px) saturate(150%);
  color: white;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 0.9em;
  font-weight: 600;
  box-shadow: 0 3px 8px rgba(246, 173, 85, 0.3);
  animation: pulse 2s infinite;
  border: 1px solid rgba(255, 255, 255, 0.2);
}

@keyframes pulse {
  0% {
    transform: scale(1);
  }

  50% {
    transform: scale(1.05);
  }

  100% {
    transform: scale(1);
  }
}

.game-status {
  text-align: center;
  margin-bottom: 30px;
  padding: 18px;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(15px) saturate(150%);
  -webkit-backdrop-filter: blur(15px) saturate(150%);
  border-radius: 16px;
  font-size: 1.2em;
  font-weight: 600;
  color: #2d3748;
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow: 0 4px 12px rgba(31, 38, 135, 0.1);
}

.game-status.winner-announced {
  background: linear-gradient(135deg, rgba(72, 187, 120, 0.8), rgba(56, 161, 105, 0.8));
  backdrop-filter: blur(20px) saturate(200%);
  -webkit-backdrop-filter: blur(20px) saturate(200%);
  color: white;
  box-shadow: 0 8px 25px rgba(72, 187, 120, 0.3);
  animation: celebrate 0.6s ease-in-out;
  border: 1px solid rgba(255, 255, 255, 0.3);
}

@keyframes celebrate {
  0% {
    transform: scale(1);
  }

  50% {
    transform: scale(1.05);
  }

  100% {
    transform: scale(1);
  }
}

.controls {
  display: flex;
  gap: 15px;
  justify-content: center;
  flex-wrap: wrap;
}

.control-btn {
  padding: 18px 36px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 16px;
  font-size: 1.2em;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  min-width: 180px;
  box-shadow: 0 6px 20px rgba(31, 38, 135, 0.2);
  position: relative;
  overflow: hidden;
  backdrop-filter: blur(10px) saturate(150%);
  -webkit-backdrop-filter: blur(10px) saturate(150%);
}

.reset-btn {
  background: rgba(229, 62, 62, 0.8);
  color: white;
}

.reset-btn:hover {
  background: rgba(197, 48, 48, 0.9);
  transform: translateY(-3px);
  box-shadow: 0 10px 25px rgba(229, 62, 62, 0.4);
}

.new-game-btn {
  background: rgba(66, 153, 225, 0.8);
  color: white;
}

.new-game-btn:hover {
  background: rgba(49, 130, 206, 0.9);
  transform: translateY(-3px);
  box-shadow: 0 10px 25px rgba(66, 153, 225, 0.4);
}

@media (max-width: 768px) {
  .container {
    padding: 15px;
    width: 100vw;
    height: 100vh;
    max-width: 100vw;
    max-height: 100vh;
    border-radius: 0;
  }

  .title {
    font-size: 2.2em;
    margin-bottom: 20px;
  }

  .game-info {
    flex-direction: column;
    gap: 15px;
    padding: 15px;
  }

  .match-info {
    justify-content: center;
    gap: 15px;
  }

  .new-scoreboard {
    flex-direction: column;
    gap: 20px;
  }

  .player-section {
    padding: 20px;
  }

  .score-display {
    font-size: 3.5em;
  }

  .center-big-score {
    min-width: 160px;
    max-width: 200px;
    padding: 15px 20px;
  }

  .center-big-score .big-score-value {
    font-size: 1.8em;
  }

  .center-big-score .big-score-separator {
    font-size: 1.4em;
  }

  .controls {
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }

  .control-btn {
    font-size: 1.1em;
    min-width: 200px;
    padding: 16px 24px;
  }

  .score-btn {
    min-width: 80px;
    padding: 12px 20px;
  }

  .container.fullscreen {
    font-size: 1em;
  }

  .container.fullscreen .score-display {
    font-size: 4em;
  }

  .container.fullscreen .center-big-score .big-score-value {
    font-size: 2em;
  }
}

.container.fullscreen .score-display {
  font-size: 20em;
}

.container.fullscreen .center-big-score .big-score-value {
  font-size: 4em;
}

.container.fullscreen .control-btn {
  min-width: 180px;
  font-size: 1.3em;
  padding: 20px 40px;
}

.container.fullscreen .player-section {
  padding: 50px 30px;
}

.container.fullscreen .center-big-score {
  padding: 30px 30px;
}

/* 添加一些额外的视觉效果 */
.score-btn:active {
  transform: translateY(1px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.control-btn:active {
  transform: translateY(1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

/* 输入框样式优化 */
.player-name input {
  transition: all 0.3s ease;
}

.player-name input:focus {
  outline: none;
  background: rgba(255, 255, 255, 0.8) !important;
  border-radius: 8px;
  padding: 4px 8px;
  box-shadow: 0 0 0 2px rgba(66, 153, 225, 0.2);
}

/* 选择框悬停效果 */
.match-info select:hover {
  border-color: #cbd5e0;
  transform: translateY(-1px);
}

/* 分数显示动画 */
.score-display {
  transition: all 0.3s ease;
}

.big-score-value {
  transition: all 0.3s ease;
}

/* 获胜时的特殊效果 */
.player-section.winner .score-display {
  animation: winnerGlow 1s ease-in-out;
}

@keyframes winnerGlow {
  0% {
    text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.1);
  }

  50% {
    text-shadow: 0 0 20px rgba(255, 255, 255, 0.8), 2px 2px 4px rgba(0, 0, 0, 0.1);
  }

  100% {
    text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.1);
  }
}
</style>
