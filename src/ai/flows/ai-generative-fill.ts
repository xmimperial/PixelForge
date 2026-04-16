'use server';
/**
 * @fileOverview A Genkit flow for intelligently filling selected areas of an image with context-aware generated content.
 *
 * - aiGenerativeFill - A function that performs generative fill on an image.
 * - AiGenerativeFillInput - The input type for the aiGenerativeFill function.
 * - AiGenerativeFillOutput - The return type for the aiGenerativeFill function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AiGenerativeFillInputSchema = z.object({
  imageWithSelectionDataUri: z
    .string()
    .describe(
      "A data URI of the image, where the selected area to be filled is represented (e.g., as transparency or a specific color). Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
  description: z.string().describe('A text prompt describing what content to generate in the selected area.'),
});
export type AiGenerativeFillInput = z.infer<typeof AiGenerativeFillInputSchema>;

const AiGenerativeFillOutputSchema = z.object({
  filledImageDataUri: z
    .string()
    .describe(
      "A data URI of the image with the selected area intelligently filled with generated content. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type AiGenerativeFillOutput = z.infer<typeof AiGenerativeFillOutputSchema>;

export async function aiGenerativeFill(input: AiGenerativeFillInput): Promise<AiGenerativeFillOutput> {
  return aiGenerativeFillFlow(input);
}

const aiGenerativeFillFlow = ai.defineFlow(
  {
    name: 'aiGenerativeFillFlow',
    inputSchema: AiGenerativeFillInputSchema,
    outputSchema: AiGenerativeFillOutputSchema,
  },
  async input => {
    const {media} = await ai.generate({
      model: 'googleai/gemini-2.5-flash-image',
      prompt: [
        {media: {url: input.imageWithSelectionDataUri}},
        {text: `Fill the selected/transparent area of the image with: ${input.description}`},
      ],
      config: {
        responseModalities: ['TEXT', 'IMAGE'],
      },
    });

    if (!media || !media.url) {
      throw new Error('No image media returned from generative fill model.');
    }

    return {
      filledImageDataUri: media.url,
    };
  }
);
