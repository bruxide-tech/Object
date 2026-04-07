/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback } from 'react';
import HandTracker from './components/HandTracker';
import Visualizer from './components/Visualizer';
import { Results } from '@mediapipe/hands';
import { motion, AnimatePresence } from 'motion/react';
import { Info, Hand, Settings2 } from 'lucide-react';

export default function App() {
  const [handResults, setHandResults] = useState<Results | null>(null);
  const [showDebug, setShowDebug] = useState(false);
  const [showInfo, setShowInfo] = useState(true);

  const handleResults = useCallback((results: Results) => {
    setHandResults(results);
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-black font-sans selection:bg-red-500/30">
      {/* Background Visualizer */}
      <Visualizer handResults={handResults} />

      {/* Hand Tracker Overlay (Small Preview) */}
      <HandTracker onResults={handleResults} showDebug={showDebug} />

      {/* UI Controls */}
      <div className="absolute top-6 left-6 z-50 flex flex-col gap-4">
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center shadow-[0_0_20px_rgba(220,38,38,0.5)]">
            <Hand className="text-white w-5 h-5" />
          </div>
          <div>
            <h1 className="text-white font-bold text-xl tracking-tight">Liquid Hand Art</h1>
            <p className="text-white/40 text-xs uppercase tracking-widest">Generative Particle System</p>
          </div>
        </motion.div>

        <div className="flex gap-2">
          <button
            onClick={() => setShowInfo(!showInfo)}
            className="p-2 rounded-lg bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10 transition-all"
            title="Toggle Info"
          >
            <Info size={20} />
          </button>
          <button
            onClick={() => setShowDebug(!showDebug)}
            className="p-2 rounded-lg bg-white/5 border border-white/10 text-white/60 hover:text-white hover:bg-white/10 transition-all"
            title="Toggle Debug View"
          >
            <Settings2 size={20} />
          </button>
        </div>
      </div>

      {/* Info Panel */}
      <AnimatePresence>
        {showInfo && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-6 left-6 z-50 max-w-sm p-6 rounded-2xl bg-black/40 backdrop-blur-xl border border-white/10"
          >
            <h2 className="text-white font-semibold mb-2">Interaction Guide</h2>
            <ul className="space-y-3 text-sm text-white/60">
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
                <span>Move your hands in front of the camera to attract particles.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
                <span>Fingertips act as high-density emitters.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
                <span>Fast movements create viscous liquid trails.</span>
              </li>
            </ul>
            <button
              onClick={() => setShowInfo(false)}
              className="mt-6 w-full py-2 rounded-lg bg-white text-black font-medium text-sm hover:bg-white/90 transition-colors"
            >
              Got it
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vignette Overlay */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.4)_100%)]" />
    </div>
  );
}

