
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Heart, Zap, Star } from 'lucide-react';

const COMPLIMENTS = [
    "Your creative vision is truly unique. That last synthesis was a masterpiece!",
    "I'm seeing a 15% increase in your prompt precision today. Keep it up!",
    "Your style is evolving. I'm detecting a shift towards more cinematic aesthetics.",
    "You've unlocked a new creative layer. Your recent outputs are in the top 5% of quality.",
    "The way you use lighting in your prompts is exceptional. You have a natural eye for detail.",
    "Your writing is becoming more authoritative. Your 'Visionary' score just went up!",
];

const AICompliment: React.FC = () => {
    // Disabled to prevent unwanted intrusive popup messages on page/section navigation
    return null;
};

export default AICompliment;
