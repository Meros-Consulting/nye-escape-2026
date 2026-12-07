"use client";

import {
  Award,
  Clock,
  Cog,
  Compass,
  Dna,
  Eye,
  FileText,
  FlaskConical,
  Gem,
  KeyRound,
  Lock,
  Map,
  Radio,
  ShieldCheck,
  Sparkles,
  Syringe,
} from "lucide-react";
import type { StoryRewardItem } from "@/types/game";

interface StoryRewardIconProps {
  iconKey: StoryRewardItem["iconKey"];
  className?: string;
}

export function StoryRewardIcon({
  iconKey,
  className = "h-5 w-5",
}: StoryRewardIconProps) {
  switch (iconKey) {
    case "vial":
      return <FlaskConical className={className} />;
    case "shield":
      return <ShieldCheck className={className} />;
    case "dna":
      return <Dna className={className} />;
    case "syringe":
      return <Syringe className={className} />;
    case "key":
      return <KeyRound className={className} />;
    case "file":
      return <FileText className={className} />;
    case "radio":
      return <Radio className={className} />;
    case "award":
      return <Award className={className} />;
    case "clock":
      return <Clock className={className} />;
    case "cog":
      return <Cog className={className} />;
    case "compass":
      return <Compass className={className} />;
    case "sparkles":
      return <Sparkles className={className} />;
    case "eye":
      return <Eye className={className} />;
    case "map":
      return <Map className={className} />;
    case "lock":
      return <Lock className={className} />;
    case "gem":
      return <Gem className={className} />;
  }
}
