# TODO

- [x] Recreate the supplied screenshot as a mobile-first Kap Carpentry dashboard.
  - Match the screenshot’s dark navy background, orange accent, typography hierarchy, spacing, rounded cards, and mobile dashboard composition.
  - Include a branded KC profile header with welcome text, the merchant ID, and a menu button.
  - Display service categories in the screenshot’s two-row card grid.
  - Show a recent bookings section with a See all link and an empty-state message when there are no bookings.
  - Provide fixed bottom navigation for Home, Bookings, Services, Inbox, and Profile.

- [x] Add 50 service categories in a horizontally swipeable interface.
  - Support left and right navigation through the category pages.
  - Preserve the two-row grid layout and show pagination feedback.
  - Include the supplied logo treatment in the profile header.

- [x] Add AI Marketing to the side panel and connect its caption and poster actions to Meta AI.
  - Allow the merchant to select a service and edit a campaign brief.
  - Generate a social-media caption and hashtags through Meta’s chat-completions API.
  - Generate a poster through Meta’s image-generation API and display the returned image in the preview.
  - Keep `MODEL_API_KEY` server-side; never send it to the browser or include it in client assets.
  - Show working, success, and error states for each request.

- [x] Connect poster-to-video generation to Hugging Face.
  - Accept the generated poster as the image-to-video input and show the generated video with playback and download controls.
  - Use the checked, currently live Hugging Face model route and server-only `HF_TOKEN`.
  - Validate request body size, prompt length, image type, and same-origin requests; return safe provider errors without logging credentials or prompts.

- [ ] Replace the static preview command with a Node server and add production runtime contracts.
  - Serve the existing route manifest, static dashboard assets, health endpoint, and marketing APIs from the Node preview server.
  - Commit the production Dockerfile and configure the managed container, hybrid static build, and published API/static routes.
  - Keep both provider credentials out of Git history and client bundles.

- [ ] Connect the project to GitHub and Vercel.
  - Move the canonical project repository through the managed GitHub confirmation workflow and save the completed implementation to `main`.
  - Link the confirmed GitHub repository to the user’s Vercel account and deploy it.
  - Add `MODEL_API_KEY` and `HF_TOKEN` to Vercel’s server-side environment settings before expecting AI endpoints to work there; these values are not copied from the Manus secret store into repository files.
