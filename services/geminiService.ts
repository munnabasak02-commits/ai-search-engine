
import { GoogleGenAI, Modality, Type, GenerateContentResponse, GroundingChunk } from '@google/genai';
import { Message, Role, GroundingSource, MessagePart } from '../types';
import { fileToBase64 } from '../utils/fileUtils';
// Fix: Import custom decodeAudioData function for raw PCM audio stream.
import { decode, encode, decodeAudioData } from '../utils/audioUtils';

let ai: GoogleGenAI | null = null;
const getAi = () => {
    if (!ai) {
        // A new instance is created for each call to use the latest API key
        // selected by the user from the dialog.
        ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    }
    return ai;
};


const IMAGE_GENERATION_KEYWORDS = ['generate an image', 'create an image', 'draw a picture', 'generate a photo', 'create a photo'];
const IMAGE_EDITING_KEYWORDS = ['edit this image', 'change this picture', 'modify this photo'];

export async function generateResponse(prompt: string, file: File | null): Promise<Message> {
  const localAi = getAi();
  const modelResponse: Message = { role: Role.MODEL, parts: [], timestamp: Date.now() };

  try {
    const promptLower = prompt.toLowerCase();
    
    // Image Generation
    if (!file && IMAGE_GENERATION_KEYWORDS.some(keyword => promptLower.includes(keyword))) {
        const response = await localAi.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [{ text: prompt }] },
            config: { responseModalities: [Modality.IMAGE] },
        });

        const imagePart = response.candidates?.[0]?.content?.parts?.[0];
        if (imagePart?.inlineData) {
            modelResponse.parts.push({
                type: 'generated_image',
                content: imagePart.inlineData.data,
                mimeType: imagePart.inlineData.mimeType,
            });
        } else {
             modelResponse.parts.push({ type: 'text', content: "I couldn't generate an image. Please try a different prompt." });
        }
        return modelResponse;
    }
    
    // Image Editing
    if (file && IMAGE_EDITING_KEYWORDS.some(keyword => promptLower.includes(keyword))) {
        const base64Data = await fileToBase64(file);
        const response = await localAi.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: { parts: [
                { inlineData: { data: base64Data.split(',')[1], mimeType: file.type } },
                { text: prompt }
            ]},
            config: { responseModalities: [Modality.IMAGE] },
        });

        const imagePart = response.candidates?.[0]?.content?.parts?.[0];
        if (imagePart?.inlineData) {
            modelResponse.parts.push({
                type: 'generated_image',
                content: imagePart.inlineData.data,
                mimeType: imagePart.inlineData.mimeType,
            });
        } else {
             modelResponse.parts.push({ type: 'text', content: "I couldn't edit the image. Please try a different prompt." });
        }
        return modelResponse;
    }

    // Standard text, search, or multi-modal query
    const contents: any = { parts: [] };
    if (prompt) contents.parts.push({ text: prompt });
    if (file) {
      const base64Data = await fileToBase64(file);
      contents.parts.push({ inlineData: { data: base64Data.split(',')[1], mimeType: file.type } });
    }

    const response = await localAi.models.generateContent({
        model: 'gemini-2.5-pro',
        contents,
        config: { tools: [{ googleSearch: {} }] }
    });
    
    modelResponse.parts.push({ type: 'text', content: response.text });

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (groundingChunks && groundingChunks.length > 0) {
        const sources: GroundingSource[] = groundingChunks
            .map((chunk: GroundingChunk) => ({
                uri: chunk.web?.uri || '',
                title: chunk.web?.title || 'Source'
            }))
            .filter(source => source.uri);
        
        if (sources.length > 0) {
            modelResponse.parts.push({ type: 'grounding', sources });
        }
    }
    
    return modelResponse;
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    throw new Error(`Failed to get response from AI: ${error.message}`);
  }
}

// --- Live Conversation ---

export interface LiveSession {
  close: () => void;
  send: (data: Blob) => void;
  stream: MediaStream;
  processor: ScriptProcessorNode;
  source: MediaStreamAudioSourceNode;
}

const LIVE_MODEL = 'gemini-2.5-flash-native-audio-preview-09-2025';

function createAudioBlob(data: Float32Array): { data: string, mimeType: string } {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
        int16[i] = data[i] * 32768;
    }
    return {
        data: encode(new Uint8Array(int16.buffer)),
        mimeType: 'audio/pcm;rate=16000',
    };
}

export async function startLiveSession(
  onTranscriptionUpdate: (transcription: string) => void,
  onTurnComplete: (turn: { user: Message, model: Message }) => void,
  onError: (error: Error) => void
): Promise<LiveSession> {
    const localAi = getAi();
    const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    let nextStartTime = 0;
    const sources = new Set<AudioBufferSourceNode>();

    let currentInputTranscription = '';
    let currentOutputTranscription = '';

    const sessionPromise = localAi.live.connect({
        model: LIVE_MODEL,
        config: {
            responseModalities: [Modality.AUDIO],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
            systemInstruction: "You are Grand AI, a friendly and helpful assistant. Keep your answers concise and conversational.",
        },
        callbacks: {
            onopen: () => {
                console.log('Live session opened.');
            },
            onmessage: async (message) => {
                if (message.serverContent?.inputTranscription) {
                    onTranscriptionUpdate(message.serverContent.inputTranscription.text);
                    currentInputTranscription += message.serverContent.inputTranscription.text;
                }
                if (message.serverContent?.outputTranscription) {
                    currentOutputTranscription += message.serverContent.outputTranscription.text;
                }
                
                const audioData = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
                if (audioData) {
                    nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
                    // Fix: Use the custom decodeAudioData function for raw PCM audio stream as per Gemini guidelines.
                    const audioBuffer = await decodeAudioData(
                        decode(audioData),
                        outputAudioContext,
                        24000,
                        1,
                    );
                    const source = outputAudioContext.createBufferSource();
                    source.buffer = audioBuffer;
                    source.connect(outputAudioContext.destination);
                    source.addEventListener('ended', () => sources.delete(source));
                    source.start(nextStartTime);
                    nextStartTime += audioBuffer.duration;
                    sources.add(source);
                }

                if (message.serverContent?.turnComplete) {
                    const userMessage: Message = { role: Role.USER, parts: [{type: 'text', content: `(Audio) ${currentInputTranscription}`}], timestamp: Date.now() };
                    const modelMessage: Message = { role: Role.MODEL, parts: [{type: 'text', content: `(Audio) ${currentOutputTranscription}`}], timestamp: Date.now() + 1 };
                    onTurnComplete({ user: userMessage, model: modelMessage });
                    currentInputTranscription = '';
                    currentOutputTranscription = '';
                }

                 if (message.serverContent?.interrupted) {
                    for (const source of sources.values()) {
                      source.stop();
                      sources.delete(source);
                    }
                    nextStartTime = 0;
                  }
            },
            onclose: () => {
                console.log('Live session closed.');
            },
            onerror: (e: any) => {
                console.error('Live session error:', e);
                onError(e);
            },
        },
    });

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const source = inputAudioContext.createMediaStreamSource(stream);
    const processor = inputAudioContext.createScriptProcessor(4096, 1, 1);

    processor.onaudioprocess = (audioProcessingEvent) => {
        const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
        const pcmBlob = createAudioBlob(inputData);
        sessionPromise.then(session => {
            session.sendRealtimeInput({ media: pcmBlob });
        });
    };
    source.connect(processor);
    processor.connect(inputAudioContext.destination);

    return {
        stream,
        source,
        processor,
        close: () => {
            stream.getTracks().forEach(track => track.stop());
            source.disconnect();
            processor.disconnect();
            inputAudioContext.close();
            outputAudioContext.close();
            sessionPromise.then(s => s.close());
        },
        send: (data: Blob) => {},
    };
}


export function stopLiveSession(session: LiveSession | null) {
  if (session) {
    session.close();
  }
}
