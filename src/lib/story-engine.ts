import {
  DEFAULT_STORY_ID,
  isValidStoryArcId,
  STORY_ARCS,
} from "@/data/stories";
import type {
  StoryArc,
  StoryBeat,
  StoryChapter,
  StoryRewardItem,
} from "@/types/game";

export interface StoryTemplateVars {
  teamName?: string;
  escapedRoom?: string;
  escapedCodename?: string;
  nextRoom?: string;
  nextCodename?: string;
  roomName?: string;
  roomCodename?: string;
}

export interface ResolvedCutscene {
  story: StoryArc;
  chapter: StoryChapter;
  actNumber: 1 | 2 | 3 | 4;
  actLabel: string;
  headline: string;
  beats: StoryBeat[];
  reward: StoryRewardItem;
  nextDoorwayReason: string;
  escapedCodename: string;
  nextCodename: string | null;
  finaleTitle?: string;
  finaleSummary?: string;
  finaleRankTitle?: string;
}

export interface DoorwayBriefing {
  story: StoryArc;
  roomCodename: string;
  actTag: string;
  reason: string;
  nextRewardPreview: StoryRewardItem;
}

export interface InventoryRewardSlot {
  reward: StoryRewardItem;
  unlocked: boolean;
}

export function getStoryArc(storyId?: string | null): StoryArc {
  if (isValidStoryArcId(storyId)) {
    return STORY_ARCS[storyId];
  }
  return STORY_ARCS[DEFAULT_STORY_ID];
}

export function getRoomCodename(
  story: StoryArc,
  roomSlug?: string | null,
  fallbackName = "Sector",
): string {
  if (roomSlug && story.roomCodenames[roomSlug]) {
    return story.roomCodenames[roomSlug];
  }
  return fallbackName;
}

export function interpolateStoryText(
  template: string,
  vars: StoryTemplateVars,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    const val = vars[key as keyof StoryTemplateVars];
    return val && val.trim().length > 0 ? val : "";
  });
}

export function resolvePrologue(
  storyId: string | null | undefined,
  params: {
    teamName: string;
    firstRoomSlug?: string | null;
    firstRoomName?: string | null;
  },
): {
  story: StoryArc;
  headline: string;
  beats: StoryBeat[];
  firstDoorwayReason: string;
  firstRoomCodename: string;
} {
  const story = getStoryArc(storyId);
  const roomName = params.firstRoomName || "your first room";
  const roomCodename = getRoomCodename(story, params.firstRoomSlug, roomName);
  const vars: StoryTemplateVars = {
    teamName: params.teamName || "Your team",
    roomName,
    roomCodename,
  };

  return {
    story,
    headline: story.prologue.headline,
    beats: story.prologue.beats.map((b) => ({
      speaker: b.speaker,
      text: interpolateStoryText(b.text, vars),
    })),
    firstDoorwayReason: interpolateStoryText(
      story.prologue.firstDoorwayReason,
      vars,
    ),
    firstRoomCodename: roomCodename,
  };
}

export function resolveRoomCutscene(params: {
  storyId?: string | null;
  roomsCleared: number;
  teamName: string;
  escapedRoomSlug?: string | null;
  escapedRoomName: string;
  nextRoomSlug?: string | null;
  nextRoomName?: string | null;
  actOverride?: 1 | 2 | 3 | 4 | null;
}): ResolvedCutscene {
  const story = getStoryArc(params.storyId);
  const chapterIndex = params.actOverride
    ? Math.min(Math.max(params.actOverride - 1, 0), story.chapters.length - 1)
    : Math.min(
        Math.max(params.roomsCleared - 1, 0),
        story.chapters.length - 1,
      );
  const chapter = story.chapters[chapterIndex];

  const escapedCodename = getRoomCodename(
    story,
    params.escapedRoomSlug,
    params.escapedRoomName,
  );
  const nextRoom = params.nextRoomName || "the next sector";
  const nextCodename = params.nextRoomName
    ? getRoomCodename(story, params.nextRoomSlug, params.nextRoomName)
    : null;

  const vars: StoryTemplateVars = {
    teamName: params.teamName || "Your team",
    escapedRoom: params.escapedRoomName,
    escapedCodename,
    nextRoom,
    nextCodename: nextCodename || nextRoom,
  };

  return {
    story,
    chapter,
    actNumber: chapter.actNumber,
    actLabel: chapter.actLabel,
    headline: chapter.headline,
    beats: chapter.beats.map((b) => ({
      speaker: b.speaker,
      text: interpolateStoryText(b.text, vars),
    })),
    reward: chapter.reward,
    nextDoorwayReason: interpolateStoryText(chapter.nextDoorwayReason, vars),
    escapedCodename,
    nextCodename,
    finaleTitle: chapter.finaleTitle
      ? interpolateStoryText(chapter.finaleTitle, vars)
      : undefined,
    finaleSummary: chapter.finaleSummary
      ? interpolateStoryText(chapter.finaleSummary, vars)
      : undefined,
    finaleRankTitle: chapter.finaleRankTitle,
  };
}

export function getDoorwayBriefing(params: {
  storyId?: string | null;
  roomsCleared: number;
  roomSlug: string;
  roomName: string;
  teamName: string;
}): DoorwayBriefing {
  const story = getStoryArc(params.storyId);
  const roomCodename = getRoomCodename(story, params.roomSlug, params.roomName);
  const vars: StoryTemplateVars = {
    teamName: params.teamName || "Your team",
    roomName: params.roomName,
    roomCodename,
    nextRoom: params.roomName,
    nextCodename: roomCodename,
  };

  const nextActIdx = Math.min(
    Math.max(params.roomsCleared, 0),
    story.chapters.length - 1,
  );
  const nextRewardPreview = story.chapters[nextActIdx].reward;

  if (params.roomsCleared <= 0) {
    return {
      story,
      roomCodename,
      actTag: "ACT I · OPENING BREACH",
      reason: interpolateStoryText(story.prologue.firstDoorwayReason, vars),
      nextRewardPreview,
    };
  }

  const prevChapter =
    story.chapters[Math.min(params.roomsCleared - 1, story.chapters.length - 1)];

  return {
    story,
    roomCodename,
    actTag: `ACT ${["I", "II", "III", "IV"][nextActIdx]} · MISSION CONTINUES`,
    reason: interpolateStoryText(prevChapter.nextDoorwayReason, vars),
    nextRewardPreview,
  };
}

export function getCollectedRewards(
  storyId: string | null | undefined,
  roomsCleared: number,
): InventoryRewardSlot[] {
  const story = getStoryArc(storyId);
  return story.chapters.map((ch, idx) => ({
    reward: ch.reward,
    unlocked: idx < roomsCleared,
  }));
}
