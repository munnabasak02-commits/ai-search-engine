
export enum Role {
  USER = 'user',
  MODEL = 'model',
}

export type TextPart = {
  type: 'text';
  content: string;
};

export type ImagePart = {
  type: 'image';
  content: string; // Base64 data URL
  mimeType: string;
};

export type GroundingSource = {
  uri: string;
  title: string;
};

export type GroundingPart = {
    type: 'grounding';
    sources: GroundingSource[];
};

export type GeneratedImagePart = {
    type: 'generated_image';
    content: string; // Base64 data string
    mimeType: string;
}

export type MessagePart = TextPart | ImagePart | GroundingPart | GeneratedImagePart;

export interface Message {
  role: Role;
  parts: MessagePart[];
  timestamp: number;
}
