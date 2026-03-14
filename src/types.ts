export interface TermCorrection {
  original: string;
  suggested: string;
  reason: string;
  confirmed?: boolean;
}

export interface SpeakerSegment {
  speaker: string;
  text: string;
  startTime?: string;
}

export interface MeetingImage {
  id: string;
  url: string;
  description: string;
  suggestedPosition?: number; // Index in segments
}

export interface ProcessedTranscript {
  originalSegments: SpeakerSegment[];
  correctedSegments: SpeakerSegment[];
  corrections: TermCorrection[];
  images: MeetingImage[];
}

export type AppStep = 'upload' | 'review-terms' | 'edit' | 'export';
