import { GoogleGenAI, Type } from "@google/genai";
import { SpeakerSegment, TermCorrection, MeetingImage } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function identifyTermCorrections(text: string, userDictionary: Record<string, string> = {}): Promise<TermCorrection[]> {
  const prompt = `
    You are an expert in technical meeting transcription. 
    Analyze the following transcript and identify potential errors in industry-specific terminology, professional names, or technical concepts.
    Common errors occur because of speech-to-text misinterpretations (e.g., "爱猫园" instead of "MO源").
    
    User Dictionary (if any): ${JSON.stringify(userDictionary)}
    
    Transcript:
    ${text}
    
    Return a JSON array of corrections.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            original: { type: Type.STRING, description: "The error found in the text" },
            suggested: { type: Type.STRING, description: "The corrected term" },
            reason: { type: Type.STRING, description: "Why this correction is suggested" }
          },
          required: ["original", "suggested", "reason"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    console.error("Failed to parse corrections", e);
    return [];
  }
}

export async function rewriteTranscript(segments: SpeakerSegment[], confirmedCorrections: TermCorrection[]): Promise<SpeakerSegment[]> {
  const correctionsMap = confirmedCorrections.reduce((acc, curr) => {
    acc[curr.original] = curr.suggested;
    return acc;
  }, {} as Record<string, string>);

  const prompt = `
    You are a professional editor. Rewrite the following meeting transcript segments to be more formal and readable.
    - Convert spoken language to written language.
    - Fix grammar and sentence structure.
    - Apply the following terminology corrections: ${JSON.stringify(correctionsMap)}
    - Maintain the speaker identity for each segment.
    - Keep the meaning intact.
    
    Segments:
    ${JSON.stringify(segments)}
    
    Return the rewritten segments as a JSON array.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            speaker: { type: Type.STRING },
            text: { type: Type.STRING }
          },
          required: ["speaker", "text"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    console.error("Failed to parse rewritten transcript", e);
    return segments;
  }
}

export async function matchImagesToText(images: {id: string, data: string}[], segments: SpeakerSegment[]): Promise<MeetingImage[]> {
  const results: MeetingImage[] = [];
  
  for (const img of images) {
    const prompt = `
      Analyze this image (likely a PPT slide or technical chart from a meeting) and determine where it belongs in the following transcript.
      
      Transcript Segments:
      ${segments.map((s, i) => `[${i}] ${s.speaker}: ${s.text}`).join('\n')}
      
      Return the suggested position (index of the segment it should follow) and a brief description.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: {
        parts: [
          { inlineData: { mimeType: "image/jpeg", data: img.data.split(',')[1] } },
          { text: prompt }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestedPosition: { type: Type.NUMBER },
            description: { type: Type.STRING }
          },
          required: ["suggestedPosition", "description"]
        }
      }
    });

    try {
      const data = JSON.parse(response.text || "{}");
      results.push({
        id: img.id,
        url: img.data,
        description: data.description,
        suggestedPosition: data.suggestedPosition
      });
    } catch (e) {
      console.error("Failed to match image", e);
    }
  }
  
  return results;
}
