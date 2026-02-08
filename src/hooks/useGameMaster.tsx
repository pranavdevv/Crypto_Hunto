"use client";

import { useTamboThread, useTamboThreadInput } from "@tambo-ai/react";
import React, { useEffect, useState, useCallback, useRef } from "react";
import { Symbol } from "./useMarketEngine";

// Anomaly types (matching Tambo component names)
export type AnomalyType =
  | "red"
  | "typo"
  | "jitter"
  | "ghost"
  | "bounce"
  | "reverse";

export function useGameMaster() {
  const { thread, isIdle, cancel } = useTamboThread();
  const { setValue, submit, isPending } = useTamboThreadInput();

  // Store the AI-generated components.
  // Now supports multiple slots per symbol: { BTC: { buy: { component, type }, ... } }
  const [activeAnomalies, setActiveAnomalies] = useState<
    Record<string, {
      buy?: { component: React.ReactNode; type: string };
      sell?: { component: React.ReactNode; type: string };
      chart?: { component: React.ReactNode; type: string };
    }>
  >({});

  // Track if we're currently processing to prevent spam
  const isProcessingRef = useRef(false);
  const lastSubmitTimeRef = useRef(0);
  const MIN_DELAY_BETWEEN_REQUESTS = 8000; // 8 seconds for stability

  // Listen for Tambo AI responses and extract rendered components
  useEffect(() => {
    if (!thread?.messages || thread.messages.length === 0) return;

    const messages = thread.messages;
    const lastMsg = messages[messages.length - 1];

    // Check if Tambo returned a component
    if (lastMsg.role === "assistant" && lastMsg.renderedComponent) {
      console.log("🤖 Tambo AI generated a component!");
      isProcessingRef.current = false; // Reset processing flag

      // Find which crypto this was for (from the previous user message)
      const lastUserMsg = messages[messages.length - 2];
      const text = lastUserMsg ? JSON.stringify(lastUserMsg.content) : "";

      // Detect which crypto the anomaly is for
      let targetSymbol = "";
      if (text.includes("BTC")) targetSymbol = "BTC";
      else if (text.includes("ETH")) targetSymbol = "ETH";
      else if (text.includes("SOL")) targetSymbol = "SOL";
      else if (text.includes("DOGE")) targetSymbol = "DOGE";

      // Detect which slot the anomaly is for
      let targetSlot: "buy" | "sell" | "chart" = "buy"; // default
      if (text.includes("SellButton")) targetSlot = "sell";
      else if (text.includes("Chart")) targetSlot = "chart";

      // Attempt to extract type from prompt
      const typeMatch = text.match(/Generate a ([\w_]+) component/);
      const anomalyType = typeMatch ? typeMatch[1] : "Unknown";

      if (targetSymbol) {
        console.log(`✅ Anomaly assigned to ${targetSymbol} [${targetSlot}] Type: ${anomalyType}`);
        setActiveAnomalies((prev) => ({
          ...prev,
          [targetSymbol]: {
            ...(prev[targetSymbol] || {}), // Keep existing anomalies for this symbol
            [targetSlot]: {
              component: lastMsg.renderedComponent,
              type: anomalyType
            }
          },
        }));
      }
    }
  }, [thread?.messages]);

  // Send a prompt to Tambo AI to generate a glitch component
  const triggerAnomaly = useCallback(
    async (symbol: Symbol, currentBalance: number) => {
      // ===== DETERMINE MODE =====
      // We check for "mock" query param OR env var
      const isMockMode = typeof window !== 'undefined' && (new URLSearchParams(window.location.search).get('mode') === 'mock' || process.env.NEXT_PUBLIC_MOCK_MODE === 'true');

      if (isMockMode) {
        console.log(`🎭 MOCK MODE: Injecting random anomaly for ${symbol}`);

        // Import components logic - in React we can't easily dynamic import inside hook without suspense
        // So we will assume they are globally available or imported at top in a real app
        // For this patch, we will rely on the GameButtons file being standard.
        // NOTE: In a real intense app we'd map these. For now we simulate structure.

        // We will just create a "Mock Component" standard React element but focusing on the TYPE string which is what matters for game logic
        const rand = Math.random();
        let slot: "buy" | "sell" | "chart" = "buy";
        let type = "";

        // Simple Randomizer for Mock Mode
        if (rand < 0.5) {
          slot = "buy";
          const types = ["GlitchBuyButton_Red", "GlitchBuyButton_Typo"];
          type = types[Math.floor(Math.random() * types.length)];
        } else if (rand < 0.8) {
          slot = "sell";
          const types = ["GlitchSellButton_Green", "GlitchSellButton_Typo"];
          type = types[Math.floor(Math.random() * types.length)];
        } else {
          slot = "chart";
          const types = ["GlitchChart_Flatline", "GlitchChart_INR"];
          type = types[Math.floor(Math.random() * types.length)];
        }

        // We can't actually instantiate components here easily without refs to them. 
        // BUT, since we are in `useGameMaster`, we mainly care about State.
        // We will modify GamePage to handle rendering if 'component' is null but 'type' is set?
        // OR better: The user wants it RESTORED. The previous code had `require` which is webpack specific but works in Next.js usually.

        try {
          const GameButtons = require('@/components/tambo/GameButtons');
          const GameCharts = require('@/components/tambo/GameCharts'); // We just created this

          let Component;

          if (slot === "buy") {
            Component = GameButtons[type];
          } else if (slot === "sell") {
            Component = GameButtons[type];
          } else {
            Component = GameCharts[type];
          }

          if (Component) {
            setActiveAnomalies(prev => ({
              ...prev,
              [symbol]: {
                ...(prev[symbol] || {}),
                [slot]: {
                  component: React.createElement(Component, { symbol }),
                  type: type
                }
              }
            }));
            console.log(`✅ MOCK: Injected ${type} on ${symbol}`);
          }
        } catch (e) {
          console.error("Mock import failed", e);
        }
        return;
      }

      // ===== REAL MODE: Use Tambo AI =====
      // Prevent spam - check multiple conditions
      const now = Date.now();
      const timeSinceLastSubmit = now - lastSubmitTimeRef.current;

      if (isPending || isProcessingRef.current) {
        console.log("⏳ Already processing, skipping...");
        return;
      }

      if (timeSinceLastSubmit < MIN_DELAY_BETWEEN_REQUESTS) {
        console.log(`⏳ Too soon (${timeSinceLastSubmit}ms), waiting...`);
        return;
      }

      // If thread is stuck, force reset
      if (!isIdle && timeSinceLastSubmit > 15000) {
        console.warn("⚠️ Thread stuck, resetting...");
        await cancel();
      } else if (!isIdle) {
        console.log("⏳ Thread not idle, skipping...");
        return;
      }

      // Mark as processing
      isProcessingRef.current = true;
      lastSubmitTimeRef.current = now;

      // Calculate risk level based on progress
      const start = 10000;
      const goal = 25000;
      const progress = Math.max(0, (currentBalance - start) / (goal - start));

      // Choose Glitch Type based on risk level
      let glitchType: string;

      if (progress < 0.3) {
        // Early game: mild anomalies
        const MILD = ["GlitchBuyButton_Typo", "GlitchBuyButton_Red"];
        glitchType = MILD[Math.floor(Math.random() * MILD.length)];
      } else if (progress < 0.6) {
        // Mid game: medium anomalies
        const MEDIUM = [
          "GlitchBuyButton_Red",
          "GlitchBuyButton_Jitter",
          "GlitchBuyButton_Typo",
        ];
        glitchType = MEDIUM[Math.floor(Math.random() * MEDIUM.length)];
      } else {
        // Late game: severe anomalies
        const SEVERE = [
          "GlitchBuyButton_Jitter",
          "GlitchBuyButton_Ghost",
          "GlitchBuyButton_Bounce",
        ];
        glitchType = SEVERE[Math.floor(Math.random() * SEVERE.length)];
      }

      // Create prompt for Tambo AI
      const prompt = `Generate a ${glitchType} component for ${symbol}. The symbol prop should be "${symbol}".`;

      console.log(`🔴 Sending to Tambo AI: ${glitchType} for ${symbol}`);

      try {
        // Set the input value
        setValue(prompt);

        // Wait a moment for setValue to propagate
        await new Promise((resolve) => setTimeout(resolve, 200));

        // Submit with streamResponse: true (matching how the chat component does it)
        await submit({
          streamResponse: false,
          resourceNames: {},
        });

        console.log("📤 Prompt sent to Tambo AI!");
      } catch (e) {
        console.error("❌ Tambo AI error:", e);
        // Important: Reset thread state on error
        await cancel();
        isProcessingRef.current = false;
      }
    },
    [setValue, submit, isPending, isIdle, cancel],
  );

  // Clear an anomaly from a specific crypto
  const clearAnomaly = useCallback((symbol: Symbol) => {
    setActiveAnomalies((prev) => {
      const next = { ...prev };
      delete next[symbol];
      return next;
    });
    console.log(`✅ Cleared anomaly on ${symbol}`);
  }, []);

  return {
    activeAnomalies,
    triggerAnomaly,
    clearAnomaly,
    anomalyCount: Object.values(activeAnomalies).reduce(
      (acc, slots) =>
        acc +
        (slots.buy ? 1 : 0) +
        (slots.sell ? 1 : 0) +
        (slots.chart ? 1 : 0),
      0,
    ),
    isReady:
      !isPending &&
      !isProcessingRef.current &&
      Date.now() - lastSubmitTimeRef.current > MIN_DELAY_BETWEEN_REQUESTS,
  };
}
