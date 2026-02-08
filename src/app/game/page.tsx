"use client";

import React from "react";
import { useMarketEngine, Symbol } from "@/hooks/useMarketEngine";
import { GlobalStats } from "@/components/game/GlobalStats";
import { CryptoCard } from "@/components/game/CryptoCard";
import { GameOver } from "@/components/game/GameOver";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { TamboProvider } from "@tambo-ai/react";
import { components, tools } from "@/lib/tambo";
import { useGameMaster } from "@/hooks/useGameMaster";
import { TransactionLog } from "@/components/game/TransactionLog";
import { getCryptoColor } from "@/lib/cryptoColors";
import { ThemeToggle } from "@/components/ThemeToggle";
import { motion } from "framer-motion";
import { PurgeDialog } from "@/components/game/PurgeDialog";


const MAX_ANOMALIES = 4; // 4 cryptos = max 4 anomalies
const WIN_BALANCE = 25000;
const GRACE_PERIOD_MS = 120000; // 2 minutes (120 seconds)
const BASE_ANOMALY_INTERVAL_MS = 20000; // 20 seconds
const INR_EXCHANGE_RATE = 85;

// Inner component to usage the hooks (must be inside Provider)
function GameContent() {
  const { gameState, buyAsset, sellAsset, setGameOver } = useMarketEngine();
  const { balance, startBalance, gameTime, assets, transactions } = gameState;
  const { activeAnomalies, triggerAnomaly, clearAnomaly, isReady } =
    useGameMaster();

  // Track active tab
  const [activeTab, setActiveTab] = React.useState<Symbol>("BTC");

  // Derive active anomalies count
  const CRYPTO_LIST: Symbol[] = ["BTC", "ETH", "SOL", "DOGE"];
  const activeAnomaliesCount =
    Object.values(activeAnomalies).filter(Boolean).length;

  // Game Over Detection
  const [gameOverReason, setGameOverReason] = React.useState<
    "anomalies" | "bankrupt" | "win" | null
  >(null);

  // Timing State for Grace Period and Anomaly Spawning
  const [gracePeriodEndTime] = React.useState<number>(Date.now() + GRACE_PERIOD_MS);
  const [nextAnomalyTime, setNextAnomalyTime] = React.useState<number>(
    Date.now() + GRACE_PERIOD_MS + 10000 // First anomaly 10s after grace period
  );
  const [showWarning, setShowWarning] = React.useState(false);

  React.useEffect(() => {
    // Check for game over conditions
    if (gameOverReason) return; // Already game over

    if (activeAnomaliesCount >= MAX_ANOMALIES) {
      setGameOverReason("anomalies");
      setGameOver(); // Stop the timer!
    } else if (balance <= 0) {
      setGameOverReason("bankrupt");
      setGameOver(); // Stop the timer!
    } else if (balance >= WIN_BALANCE) {
      setGameOverReason("win");
      setGameOver(); // Stop the timer!
    }
  }, [activeAnomaliesCount, balance, gameOverReason, setGameOver]);

  const handleRestart = () => {
    window.location.reload();
  };

  // Purge Dialog State
  const [isPurgeDialogOpen, setIsPurgeDialogOpen] = React.useState(false);

  const handleReport = () => {
    setIsPurgeDialogOpen(true);
  };

  const handlePurgeConfirm = (selectedType: "button" | "chart") => {
    const anomalies = activeAnomalies[activeTab];
    if (!anomalies) return;

    let hasAnomaly = false;

    if (selectedType === "button") {
      hasAnomaly = !!(anomalies.buy || anomalies.sell);
    } else if (selectedType === "chart") {
      hasAnomaly = !!anomalies.chart;
    }

    if (hasAnomaly) {
      clearAnomaly(activeTab);
      setIsPurgeDialogOpen(false);
      console.log("✅ PURGE SUCCESSFUL");
    } else {
      console.log("❌ PURGE FAILED");
      setIsPurgeDialogOpen(false);
    }
  };

  // ===== GAME OVER: ALL TABS ANOMALIED FOR 30s =====
  const [allAnomaliesStartTime, setAllAnomaliesStartTime] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (gameOverReason) return;

    const allTabsHaveAnomalies = CRYPTO_LIST.every((sym) => !!activeAnomalies[sym]);

    if (allTabsHaveAnomalies) {
      if (allAnomaliesStartTime === null) {
        // Start the timer
        setAllAnomaliesStartTime(Date.now());
        console.log("⚠️ ALL CRYPTOS ANOMALIED! 30s countdown started...");
      } else {
        // Check if 30 seconds have passed
        const elapsed = Date.now() - allAnomaliesStartTime;
        if (elapsed >= 30000) {
          console.log("💀 GAME OVER: All cryptos anomalied for 30+ seconds");
          setGameOverReason("anomalies");
          setGameOver();
        }
      }
    } else {
      // Reset timer if not all have anomalies
      if (allAnomaliesStartTime !== null) {
        console.log("✅ Timer reset: Not all cryptos have anomalies");
        setAllAnomaliesStartTime(null);
      }
    }
  }, [activeAnomalies, allAnomaliesStartTime, gameOverReason, setGameOver]);

  // ===== AUTOMATIC ANOMALY INJECTION (DYNAMIC TIMING) =====
  React.useEffect(() => {
    if (gameOverReason) return;

    const now = Date.now();
    const timeRemainingInGrace = gracePeriodEndTime - now;

    // 1. GRACE PERIOD HANDLING
    if (timeRemainingInGrace > 0) {
      // Show warning in last 10 seconds of grace period
      if (timeRemainingInGrace < 10000 && !showWarning) {
        setShowWarning(true);
      }
      return;
    }

    if (showWarning) setShowWarning(false);

    // 2. TIMING CHECK
    if (now < nextAnomalyTime) return;

    // 3. SPAWN LOGIC
    if (activeAnomaliesCount >= MAX_ANOMALIES) {
      setNextAnomalyTime(now + 5000);
      return;
    }

    if (!isReady) {
      setNextAnomalyTime(now + 2000);
      return;
    }

    const availableCryptos = CRYPTO_LIST.filter(
      (sym) => !activeAnomalies[sym],
    );

    if (availableCryptos.length > 0) {
      const randomSymbol =
        availableCryptos[Math.floor(Math.random() * availableCryptos.length)];
      triggerAnomaly(randomSymbol, balance);
    }

    // 4. CALCULATE NEXT INTERVAL
    const progress = Math.max(0, (balance - startBalance) / (WIN_BALANCE - startBalance));

    let minAlpha = 10000;
    let maxAlpha = 35000;

    if (progress >= 0.75) maxAlpha = 20000;
    else if (progress >= 0.50) maxAlpha = 25000;
    else if (progress >= 0.25) maxAlpha = 30000;

    const alpha = Math.floor(Math.random() * (maxAlpha - minAlpha + 1)) + minAlpha;
    const totalInterval = BASE_ANOMALY_INTERVAL_MS + alpha;

    console.log(`⏱️ Next anomaly in ${(totalInterval / 1000).toFixed(1)}s`);
    setNextAnomalyTime(now + totalInterval);

  }, [
    gameTime,
    balance,
    startBalance,
    activeAnomaliesCount,
    activeAnomalies,
    triggerAnomaly,
    gameOverReason,
    isReady,
    gracePeriodEndTime,
    nextAnomalyTime,
    showWarning
  ]);

  return (
    <>
      {/* Game Over Overlay */}
      {gameOverReason && (
        <GameOver
          reason={gameOverReason}
          finalBalance={balance}
          startBalance={startBalance}
          gameTime={gameTime * 2} // Convert ticks to seconds (TICK_RATE_MS = 2000)
          onRestart={handleRestart}
        />
      )}

      <div
        className="min-h-screen text-base font-sans flex justify-center relative transition-colors duration-300"
        style={{ backgroundColor: "var(--bg-primary)" }}
      >
        {/* Background accent */}
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-64 sm:w-96 h-64 sm:h-96 rounded-full blur-3xl pointer-events-none opacity-20"
          style={{ backgroundColor: "var(--accent-primary)" }}
        />

        {/* Theme Toggle */}
        <motion.div
          className="absolute top-3 sm:top-4 right-3 sm:right-4 z-40"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          <ThemeToggle />
        </motion.div>

        <div className="w-full max-w-7xl space-y-4 sm:space-y-6 relative z-10 p-3 sm:p-4">
          {/* Header / Global Stats */}
          <GlobalStats
            balance={balance}
            startBalance={startBalance}
            gameTime={gameTime}
            activeAnomaliesCount={activeAnomaliesCount}
          />

          {/* GRACE PERIOD WARNING */}
          {Date.now() < gracePeriodEndTime && (
            <>
              <div className="w-full bg-blue-900/30 border border-blue-500/50 p-2 text-center text-blue-200 text-sm font-mono animate-pulse">
                🛡️ GRACE PERIOD ACTIVE: MEMORIZE THE INTERFACE ({Math.ceil((gracePeriodEndTime - Date.now()) / 1000)}s)
              </div>
              {showWarning && (
                <div className="mt-2 w-full bg-yellow-900/80 border-y-2 border-yellow-500 p-4 text-center text-white font-bold text-2xl animate-pulse tracking-[0.2em] shadow-[0_0_30px_rgba(234,179,8,0.5)]">
                  ⚠️ SYSTEM WARNING: ANOMALIES IMMINENT ⚠️
                </div>
              )}
            </>
          )}

          {/* Main Content Grid: Game + Transaction Log */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 sm:gap-6">
            {/* LEFT COLUMN: Main Game */}
            <motion.div
              className="space-y-4 sm:space-y-6"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
            >
              <Card
                className="border min-h-[400px] sm:min-h-[500px] transition-colors duration-300"
                style={{
                  backgroundColor: "var(--card-bg)",
                  borderColor: "var(--border-color)",
                  boxShadow: "var(--shadow-lg)",
                }}
              >
                <CardContent className="p-3 sm:p-6">
                  <Tabs
                    defaultValue="BTC"
                    className="w-full"
                    onValueChange={(value) => setActiveTab(value as Symbol)}
                  >
                    <TabsList className="grid w-full grid-cols-4 mb-6 sm:mb-8 p-1 gap-1"
                      style={{
                        backgroundColor: "var(--bg-tertiary)",
                      }}
                    >
                      {CRYPTO_LIST.map((symbol) => {
                        const color = getCryptoColor(symbol);
                        return (
                          <TabsTrigger
                            key={symbol}
                            value={symbol}
                            className={`
                              font-mono font-bold text-xs sm:text-sm
                              data-[state=active]:bg-gradient-to-r data-[state=active]:${color.gradient}
                              data-[state=active]:text-white
                              data-[state=inactive]:opacity-60
                              transition-all
                            `}
                          >
                            {symbol}
                          </TabsTrigger>
                        );
                      })}
                    </TabsList>

                    {CRYPTO_LIST.map((symbol) => {
                      const asset = assets[symbol];
                      const anomaly = activeAnomalies[symbol];

                      // Check for INR Glitch
                      const isINR = anomaly?.chart?.type === "GlitchChart_INR";
                      const currencyLabel = isINR ? "INR" : "USD";
                      const inrRate = 85;

                      return (
                        <TabsContent
                          key={symbol}
                          value={symbol}
                          className="space-y-3 sm:space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300"
                        >
                          <CryptoCard
                            symbol={symbol}
                            price={asset.price}
                            history={asset.history}
                            holdings={asset.holdings}
                            currency={currencyLabel}
                            onBuy={(amount) => {
                              // EXPLOIT: If INR, user pays 1/85th of the actual price!
                              const multiplier = isINR ? (1 / inrRate) : 1;
                              buyAsset(symbol, amount, multiplier);
                            }}
                            onSell={(amount) => {
                              // PENALTY: Valid sales in INR pay out peanuts
                              const multiplier = isINR ? (1 / inrRate) : 1;
                              sellAsset(symbol, amount, multiplier);
                            }}
                            customBuyButton={anomaly?.buy?.component}
                            customSellButton={anomaly?.sell?.component}
                            customChart={anomaly?.chart?.component}
                          />
                        </TabsContent>
                      );
                    })}
                  </Tabs>
                </CardContent>
              </Card>

              {/* SCAN & PURGE Button */}
              <motion.div
                className="flex justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
              >
                <motion.button
                  onClick={handleReport}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="px-6 sm:px-8 py-2.5 sm:py-3 rounded-lg hover:opacity-80 transition-all uppercase tracking-widest text-xs sm:text-sm font-bold shadow-lg animate-pulse"
                  style={{
                    backgroundColor: "rgba(239, 68, 68, 0.1)",
                    color: "var(--accent-danger)",
                    border: "1px solid rgba(239, 68, 68, 0.3)",
                  }}
                >
                  SCAN & PURGE SYSTEMS
                </motion.button>
              </motion.div>

              <PurgeDialog
                isOpen={isPurgeDialogOpen}
                onClose={() => setIsPurgeDialogOpen(false)}
                onConfirm={handlePurgeConfirm}
              />
            </motion.div>

            {/* RIGHT COLUMN: Transaction Log */}
            <TransactionLog transactions={transactions} />
          </div>
        </div>
      </div>
    </>
  );
}

export default function GamePage() {
  return (
    <TamboProvider
      apiKey={process.env.NEXT_PUBLIC_TAMBO_API_KEY!}
      components={components}
      tools={tools}
      tamboUrl={process.env.NEXT_PUBLIC_TAMBO_URL}
    >
      <GameContent />
    </TamboProvider>
  );
}
