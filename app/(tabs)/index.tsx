/**
 * MINESWEEPER — STRATEGY OVERVIEW
 *
 * Board Generation:
 *   The grid is a flat array of (gridSize × gridSize) cells identified by a
 *   single index (row * gridSize + col), keeping neighbour lookups simple.
 *
 * Bomb Placement:
 *   Bombs are placed AFTER the first tap so the player can never lose on move
 *   one. The tapped cell and all 8 neighbours are excluded from placement.
 *
 * Number Calculation:
 *   adjacentBombCount() counts how many of a cell's ≤8 neighbours are bombs.
 *   Runs at reveal-time rather than up-front, keeping state minimal.
 *
 * Flood Reveal (BFS):
 *   When a 0-adjacent-bomb cell is tapped, a BFS auto-reveals all connected
 *   zero-cells and their numbered borders — standard Minesweeper behaviour.
 *
 * Controls:
 *   - "Grid Size" input  → sets rows × cols (2–50)
 *   - "Bombs" input      → sets mine count
 *   - REGENERATE button  → resets everything for a fresh game
 *   - Win: all non-bomb cells revealed. Loss: bomb cell tapped.
 *
 * File structure:
 *   lib/minesweeper.ts  — pure game logic (no React)
 *   app/(tabs)/index.tsx — this file, UI only
 */

import React, { useCallback, useRef, useState } from 'react';
import {
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  adjacentBombCount,
  floodReveal,
  NUMBER_COLORS,
  placeBombs,
  type GameStatus,
} from '@/lib/minesweeper';

const H_PAD = 16;

export default function MinesweeperScreen() {
  // ── Inputs ──────────────────────────────────────────────────────────────────
  const [sizeInput, setSizeInput] = useState('10');
  const [bombInput, setBombInput] = useState('15');

  // ── Game state ───────────────────────────────────────────────────────────────
  const [gridSize, setGridSize] = useState(10);
  const [bombs, setBombs] = useState<Set<number>>(new Set());
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [explodedIdx, setExplodedIdx] = useState<number | null>(null);
  const [gameStatus, setGameStatus] = useState<GameStatus>('idle');

  // Ref avoids stale-closure issues on rapid first-tap
  const isFirstTap = useRef(true);

  const total = gridSize * gridSize;

  // ── Responsive cell sizing ───────────────────────────────────────────────────
  const screenWidth = Dimensions.get('window').width;
  const cellSize = Math.min(32, Math.floor((screenWidth - H_PAD * 2) / gridSize));
  const fontSize = Math.max(7, Math.min(13, cellSize * 0.44));

  // ── Reset ────────────────────────────────────────────────────────────────────
  const resetGame = (newSize: number) => {
    setGridSize(newSize);
    setBombs(new Set());
    setRevealed(new Set());
    setExplodedIdx(null);
    setGameStatus('idle');
    isFirstTap.current = true;
  };

  const handleRegenerate = () => {
    const n = parseInt(sizeInput, 10);
    if (!isNaN(n) && n >= 2 && n <= 50) resetGame(n);
  };

  // ── Cell press ───────────────────────────────────────────────────────────────
  const handleCellPress = useCallback(
    (idx: number) => {
      if (gameStatus === 'won' || gameStatus === 'lost') return;
      if (revealed.has(idx)) return;

      let currentBombs = bombs;

      // First tap: place bombs now so this cell is always safe
      if (isFirstTap.current) {
        isFirstTap.current = false;
        const bombCount = Math.max(1, Math.min(parseInt(bombInput, 10) || 15, total - 9));
        currentBombs = placeBombs(total, bombCount, idx, gridSize);
        setBombs(currentBombs);
        setGameStatus('playing');
      }

      // Hit a bomb → game over, reveal all bombs
      if (currentBombs.has(idx)) {
        const allRevealed = new Set(revealed);
        currentBombs.forEach(b => allRevealed.add(b));
        setRevealed(allRevealed);
        setExplodedIdx(idx);
        setGameStatus('lost');
        return;
      }

      // Safe cell → flood reveal
      const next = floodReveal(idx, gridSize, currentBombs, revealed);
      setRevealed(next);

      // Win check: all non-bomb cells revealed
      const safeCells = total - currentBombs.size;
      const revealedSafe = [...next].filter(i => !currentBombs.has(i)).length;
      if (revealedSafe >= safeCells) setGameStatus('won');
    },
    [gameStatus, revealed, bombs, bombInput, total, gridSize]
  );

  // ── Derived display helpers ──────────────────────────────────────────────────
  const statusText = (): string => {
    if (gameStatus === 'won') return '🎉 You Win!';
    if (gameStatus === 'lost') return '💥 Game Over!';
    const configured = Math.max(1, Math.min(parseInt(bombInput, 10) || 15, total - 9));
    if (gameStatus === 'idle') return `Tap any cell to start  •  💣 ${configured} bombs`;
    const revealedSafe = [...revealed].filter(i => !bombs.has(i)).length;
    return `💣 ${bombs.size} bombs  •  ${total - bombs.size - revealedSafe} cells left`;
  };

  const getCellLabel = (idx: number): string => {
    if (!revealed.has(idx)) return '';
    if (bombs.has(idx)) return '💣';
    const adj = adjacentBombCount(idx, gridSize, bombs);
    return adj > 0 ? String(adj) : '';
  };

  const getNumberColor = (idx: number): string => {
    if (!revealed.has(idx) || bombs.has(idx)) return '#1C1C1E';
    return NUMBER_COLORS[adjacentBombCount(idx, gridSize, bombs)] ?? '#1C1C1E';
  };

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {/* Title */}
      <Text style={styles.title}>💣 Minesweeper</Text>

      {/* Status bar */}
      <View style={styles.statusBar}>
        <Text
          style={[
            styles.statusText,
            gameStatus === 'won' && styles.wonText,
            gameStatus === 'lost' && styles.lostText,
          ]}
        >
          {statusText()}
        </Text>
      </View>

      {/* Grid */}
      <View style={[styles.gridWrapper, { width: cellSize * gridSize }]}>
        {Array.from({ length: gridSize }, (_, row) => (
          <View key={row} style={styles.row}>
            {Array.from({ length: gridSize }, (_, col) => {
              const idx = row * gridSize + col;
              const isRevealed = revealed.has(idx);
              const isBomb = isRevealed && bombs.has(idx);
              const isExploded = idx === explodedIdx;
              const adj = isRevealed && !isBomb ? adjacentBombCount(idx, gridSize, bombs) : 0;

              return (
                <TouchableOpacity
                  key={col}
                  style={[
                    styles.cell,
                    { width: cellSize, height: cellSize },
                    isRevealed && !isBomb && styles.cellRevealed,
                    isRevealed && !isBomb && adj === 0 && styles.cellEmpty,
                    isBomb && !isExploded && styles.cellBomb,
                    isExploded && styles.cellExploded,
                  ]}
                  onPress={() => handleCellPress(idx)}
                  activeOpacity={isRevealed ? 1 : 0.55}
                  accessibilityLabel={`Row ${row + 1} col ${col + 1}`}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.cellText,
                      { fontSize, color: getNumberColor(idx) },
                      isBomb && { fontSize: Math.max(8, cellSize * 0.55) },
                    ]}
                    numberOfLines={1}
                  >
                    {getCellLabel(idx)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        ))}
      </View>

      {/* Controls */}
      <View style={styles.controls}>
        <Text style={styles.label}>Grid Size (rows × cols)</Text>
        <TextInput
          style={styles.input}
          value={sizeInput}
          onChangeText={setSizeInput}
          keyboardType="numeric"
          textAlign="center"
          returnKeyType="done"
          onSubmitEditing={handleRegenerate}
          placeholder="2 – 50"
          accessibilityLabel="Grid size"
        />

        <Text style={styles.label}>Number of Bombs 💣</Text>
        <TextInput
          style={styles.input}
          value={bombInput}
          onChangeText={setBombInput}
          keyboardType="numeric"
          textAlign="center"
          returnKeyType="done"
          onSubmitEditing={handleRegenerate}
          placeholder="e.g. 15"
          accessibilityLabel="Number of bombs"
        />

        <TouchableOpacity
          style={styles.button}
          onPress={handleRegenerate}
          activeOpacity={0.8}
          accessibilityLabel="Regenerate board"
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>🔄  REGENERATE</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F2F2F7' },
  content: {
    paddingHorizontal: H_PAD,
    paddingTop: 20,
    paddingBottom: 48,
    alignItems: 'center',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1C1C1E',
    marginBottom: 10,
    letterSpacing: 0.5,
  },
  statusBar: { alignSelf: 'stretch', minHeight: 36, justifyContent: 'center', marginBottom: 12 },
  statusText: { fontSize: 14, color: '#555', textAlign: 'center' },
  wonText: { color: '#34C759', fontWeight: '700', fontSize: 18 },
  lostText: { color: '#FF3B30', fontWeight: '700', fontSize: 18 },
  gridWrapper: { borderWidth: 2, borderColor: '#AEAEB2', backgroundColor: '#AEAEB2' },
  row: { flexDirection: 'row' },
  cell: {
    backgroundColor: '#C8C8CE',
    borderWidth: 0.5,
    borderColor: '#AEAEB2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellRevealed: { backgroundColor: '#E5E5EA' },
  cellEmpty: { backgroundColor: '#D8D8DC' },
  cellBomb: { backgroundColor: '#FFD6D6' },
  cellExploded: { backgroundColor: '#FF3B30' },
  cellText: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  controls: { alignSelf: 'stretch', marginTop: 20 },
  label: { fontSize: 14, color: '#3A3A3C', marginBottom: 6, fontWeight: '500' },
  input: {
    height: 44,
    borderWidth: 1.5,
    borderColor: '#C8C8CE',
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    fontSize: 16,
    color: '#1C1C1E',
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  button: {
    height: 50,
    backgroundColor: '#4A90E2',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', letterSpacing: 1.1 },
});
