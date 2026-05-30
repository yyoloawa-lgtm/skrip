"use client";

import { useState, useEffect, useRef } from "react";
import { Lock, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// Access code to protect the app. Can be configured via env or falls back to "2301".
const CORRECT_CODE = process.env.NEXT_PUBLIC_ACCESS_CODE || "2301";

interface AccessGateProps {
  children: React.ReactNode;
}

export function AccessGate({ children }: AccessGateProps) {
  const [verified, setVerified] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pin, setPin] = useState(["", "", "", ""]);
  const [error, setError] = useState(false);

  const inputRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  useEffect(() => {
    setMounted(true);
    const isVerified = sessionStorage.getItem("jurnalfinder_access_verified");
    if (isVerified === "true") {
      setVerified(true);
    }
  }, []);

  // Auto focus first input box on mount
  useEffect(() => {
    if (mounted && !verified) {
      setTimeout(() => inputRefs[0].current?.focus(), 150);
    }
  }, [mounted, verified]);

  // Automatically verify when all 4 digits are entered
  useEffect(() => {
    const fullPin = pin.join("");
    if (fullPin.length === 4) {
      handleVerify(fullPin);
    }
  }, [pin]);

  const handleVerify = (enteredPin: string) => {
    if (enteredPin === CORRECT_CODE) {
      sessionStorage.setItem("jurnalfinder_access_verified", "true");
      setVerified(true);
      setError(false);
    } else {
      setError(true);
      setPin(["", "", "", ""]);
      setTimeout(() => {
        inputRefs[0].current?.focus();
      }, 50);
      // Reset error after shake animation finishes
      setTimeout(() => setError(false), 800);
    }
  };

  const handleChange = (value: string, index: number) => {
    const cleanValue = value.replace(/\D/g, "");
    if (!cleanValue) {
      const newPin = [...pin];
      newPin[index] = "";
      setPin(newPin);
      return;
    }

    const newPin = [...pin];
    newPin[index] = cleanValue.slice(-1);
    setPin(newPin);

    // Auto-focus next input box
    if (index < 3) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, index: number) => {
    if (e.key === "Backspace") {
      if (!pin[index] && index > 0) {
        const newPin = [...pin];
        newPin[index - 1] = "";
        setPin(newPin);
        inputRefs[index - 1].current?.focus();
      } else {
        const newPin = [...pin];
        newPin[index] = "";
        setPin(newPin);
      }
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs[index - 1].current?.focus();
    } else if (e.key === "ArrowRight" && index < 3) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
    if (!pastedData) return;

    const newPin = [...pin];
    for (let i = 0; i < 4; i++) {
      if (pastedData[i]) {
        newPin[i] = pastedData[i];
      }
    }
    setPin(newPin);

    const focusIndex = Math.min(pastedData.length, 3);
    inputRefs[focusIndex].current?.focus();
  };

  if (!mounted) {
    return (
      <div className="fixed inset-0 bg-background flex items-center justify-center">
        <div className="h-6 w-6 animate-pulse rounded-full bg-primary/20" />
      </div>
    );
  }

  return (
    <AnimatePresence mode="wait">
      {!verified ? (
        <motion.div
          key="gate"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#090b11] p-4 font-sans select-none"
        >
          {/* Decorative Ambient Lights */}
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] rounded-full bg-primary/10 blur-[100px] pointer-events-none" />
          <div className="absolute bottom-1/4 left-1/3 w-[250px] h-[250px] rounded-full bg-blue-500/5 blur-[80px] pointer-events-none" />

          {/* Verification Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 280 }}
            className={`relative w-full max-w-[380px] rounded-2xl border bg-card/60 backdrop-blur-xl p-6 sm:p-8 shadow-2xl transition-all duration-300 ${
              error
                ? "border-red-500/40 shadow-red-500/5 animate-[shake_0.4s_ease-in-out]"
                : "border-border/60 shadow-black/40"
            }`}
          >
            {/* Lock Icon */}
            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20 text-primary">
              <Lock className="h-6 w-6" />
            </div>

            {/* Typography */}
            <div className="text-center mb-7">
              <h1 className="text-xl font-bold tracking-tight text-foreground">Akses Terkunci</h1>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                Silakan masukkan 4-digit PIN akses untuk membuka dashboard JurnalFinder.
              </p>
            </div>

            {/* OTP Grid Input */}
            <div className="flex justify-center gap-3.5 mb-6">
              {pin.map((digit, index) => (
                <input
                  key={index}
                  ref={inputRefs[index]}
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleChange(e.target.value, index)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  onPaste={handlePaste}
                  className={`w-14 h-14 rounded-xl border bg-background/40 text-center text-xl font-bold transition-all focus:outline-none focus:ring-2 ${
                    error
                      ? "border-red-500/50 focus:ring-red-500/20 text-red-400"
                      : "border-border/80 focus:border-primary/50 focus:ring-primary/20 text-foreground"
                  }`}
                  aria-label={`Digit ke-${index + 1}`}
                />
              ))}
            </div>

            {/* Error feedback */}
            <div className="h-5 mb-2 flex items-center justify-center">
              <AnimatePresence>
                {error && (
                  <motion.p
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="text-xs font-semibold text-red-400"
                  >
                    PIN salah! Silakan coba lagi.
                  </motion.p>
                )}
              </AnimatePresence>
            </div>

            {/* Submit Button */}
            <button
              onClick={() => handleVerify(pin.join(""))}
              className="w-full flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:bg-primary/95 active:scale-[0.98]"
            >
              <span>Buka Akses</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            {/* Footnote */}
            <p className="mt-6 text-center text-[10px] text-muted-foreground/50 tracking-wider uppercase">
              JurnalFinder • Session Guard
            </p>
          </motion.div>

          {/* Shake animation CSS styling embedded */}
          <style jsx global>{`
            @keyframes shake {
              0%, 100% { transform: translateX(0); }
              20%, 60% { transform: translateX(-6px); }
              40%, 80% { transform: translateX(6px); }
            }
          `}</style>
        </motion.div>
      ) : (
        <motion.div
          key="content"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="flex-1 flex flex-col min-h-screen"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
