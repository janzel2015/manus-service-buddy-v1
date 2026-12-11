# Provider API notes

All text and marketing copy generation uses the xAI Grok API with the server-side `XAI_API_KEY`.

- Text, captions, and AI prompt suggestions use `POST https://api.x.ai/v1/chat/completions`.
- Before text generation, the server checks `GET https://api.x.ai/v1/language-models` and selects a Grok text model available to the configured API key. It falls back through other supported Grok model IDs if a model returns 404.
- Poster text-to-image uses `POST https://api.x.ai/v1/images/generations` with Grok Imagine Image 2.0.
- Poster-to-video uses xAI's video generation endpoint with Grok Imagine Video.

Keep `XAI_API_KEY` only in server-side Vercel Environment Variables. Never expose it in browser code.

Official references: [xAI language models](https://docs.x.ai/developers/rest-api-reference/inference/models), [chat completions](https://docs.x.ai/developers/rest-api-reference/inference/chat-completions), [image generation](https://docs.x.ai/developers/rest-api-reference/inference/images), and [video generation](https://docs.x.ai/developers/rest-api-reference/inference/videos).
