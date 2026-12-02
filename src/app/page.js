"use client";

import { useState } from "react";
import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import StudioSection from "@/components/StudioSection";
import VoiceShowcaseSection from "@/components/VoiceShowcaseSection";
import ArchitectureSection from "@/components/ArchitectureSection";
import FooterSection from "@/components/FooterSection";
import { useTTSEngine } from "@/hooks/useTTSEngine";
import { KOKORO_VOICES, SAMPLE_SCRIPTS } from "@/data/voices";

export default function HomePage() {
  const tts = useTTSEngine();
  const [text, setText] = useState(SAMPLE_SCRIPTS[0].text);
  const [selectedVoiceId, setSelectedVoiceId] = useState(KOKORO_VOICES[0].id);
  const [speed, setSpeed] = useState(1.0);

  return (
    <div className="relative z-10 min-h-screen">
      <Navbar backendLabel={tts.backendLabel} />

      <main>
        <HeroSection />

        <StudioSection
          tts={tts}
          text={text}
          setText={setText}
          selectedVoiceId={selectedVoiceId}
          setSelectedVoiceId={setSelectedVoiceId}
          speed={speed}
          setSpeed={setSpeed}
        />

        <VoiceShowcaseSection
          tts={tts}
          speed={speed}
          setSelectedVoiceId={setSelectedVoiceId}
          setText={setText}
        />

        <ArchitectureSection />
      </main>

      <FooterSection />
    </div>
  );
}