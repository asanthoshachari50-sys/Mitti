# Mitti

Learn English with Mittu, a talking companion with Telugu, Tamil and English guidance. The 196 words and phrases include greetings, family, meals, shopping, travel and asking for help.

[Import Mitti into Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fasanthoshachari50-sys%2FMitti)

## Deployment

1. In [Vercel](https://vercel.com/new), import the existing asanthoshachari50-sys/Mitti repository. Choose Other and leave the root directory at the repository root. Use Node 24 and npm run build. The output directory is public. The api directory contains a Node function.
2. Create a dedicated [Upstash Redis](https://console.upstash.com/) database with eviction disabled. Copy the REST URL and read/write token into Vercel environment variables named UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Use separate databases for previews and production.
3. For cloud voices and optional transcription, add SARVAM_API_KEY from [Sarvam](https://dashboard.sarvam.ai/). Keep all credentials server-side. Set provider spending limits. VOICE_DAILY_LIMIT defaults to 500 speech requests across the deployment per UTC day. A single guided turn can use multiple requests. This request limit cannot guarantee a spending cap.
4. Deploy or redeploy after changes. Visit /api?action=config on the new domain. Both accounts and voice should be true. This checks configuration presence only.
5. Open over HTTPS. Test a greeting and slower replay in each language. Create two accounts and record a short phrase with My turn. Tap Stop and check playback. Only tap Check my words if you agree to send this clip to Sarvam. Check that recordings and progress survive login and remain separate.

## Storage and privacy

Without Redis only temporary name-based practice is available. Without cloud voice, playback uses device speech voices and captions. Select the language at the top. No API key is needed for browser speech. Individual speech engines may process prompts remotely.

Signed-in attempts are stored as audio in Redis until deleted. Voice clips use space quickly. Monitor usage and backups. The old private site's accounts and recordings are not copied. Sessions expire after 24 hours. There is no password recovery. Guests lose clips on navigation. The recorded voice check compares the transcript to the English phrase or either translation. It does not grade pronunciation or answer arbitrary questions. Recognition may miss accents or background speech.

Before inviting children or launching at scale, establish consent, retention and deletion procedures, configure Vercel firewall and quotas, and test real devices, traffic and storage capacity.

## Development

No third-party npm dependencies. Run npm test for simulated accounts, all guidance sequences and mocked cloud services. Use vercel dev with local environment variables for full-stack development. Do not commit credentials. The public HTML contains the curriculum. The API uses Sarvam Bulbul v3 and Saaras v4.
