'use server';
/**
 * @fileOverview An AI agent for removing the background from an image.
 *
 * - removeBackgroundImage - A function that handles the background removal process.
 * - RemoveBackgroundImageInput - The input type for the removeBackgroundImage function.
 * - RemoveBackgroundImageOutput - The return type for the removeBackgroundImage function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const RemoveBackgroundImageInputSchema = z.object({
  imageDataUri: z
    .string()
    .describe(
      "A photo of an image, as a data URI that must include a MIME type and use Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type RemoveBackgroundImageInput = z.infer<
  typeof RemoveBackgroundImageInputSchema
>;

const RemoveBackgroundImageOutputSchema = z.object({
  processedImageDataUri: z
    .string()
    .describe(
      "The processed image with the background removed, as a data URI that includes a MIME type and uses Base64 encoding. Expected format: 'data:<mimetype>;base64,<encoded_data>'."
    ),
});
export type RemoveBackgroundImageOutput = z.infer<
  typeof RemoveBackgroundImageOutputSchema
>;

export async function removeBackgroundImage(
  input: RemoveBackgroundImageInput
): Promise<RemoveBackgroundImageOutput> {
  return removeBackgroundImageFlow(input);
}

const prompt = ai.definePrompt({
  name: 'removeBackgroundImagePrompt',
  input: {schema: RemoveBackgroundImageInputSchema},
  output: {schema: RemoveBackgroundImageOutputSchema},
  prompt: [
    {media: {url: '{{{imageDataUri}}}'}},
    {
      text:
        'Remove the background from this image. Provide the output as an image with a transparent background. Focus on isolating the main subject.',
    },
  ],
  config: {
    responseModalities: ['TEXT', 'IMAGE'],
  },
  model: 'googleai/gemini-2.5-flash-image',
});

const removeBackgroundImageFlow = ai.defineFlow(
  {
    name: 'removeBackgroundImageFlow',
    inputSchema: RemoveBackgroundImageInputSchema,
    outputSchema: RemoveBackgroundImageOutputSchema,
  },
  async input => {
    const {media} = await prompt(input);

    if (!media) {
      throw new Error('No media found in the response.');
    }

    // The media object directly contains the data URI for the processed image.
    return {processedImageDataUri: media.url};
  }
);
