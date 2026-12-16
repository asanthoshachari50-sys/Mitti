# Mitti

Learn English with Mittu, a talking companion with English controls and automatic English and Telugu guidance. The 196 words and phrases include greetings, family, meals, shopping, travel and asking for help.

[Import Mitti into Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fasanthoshachari50-sys%2FMitti)

## Deployment

1. In [Vercel](https://vercel.com/new), import the existing asanthoshachari50-sys/Mitti repository. Choose Other and leave the root directory at the repository root. Use Node 24 and npm run build. The output directory is public. The api directory contains a Node function.
2. Create a dedicated [Upstash Redis](https://console.upstash.com/) database with eviction disabled. Copy the REST URL and read/write token into Vercel environment variables named UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Use separate databases for previews and production.
3. For cloud voices and optional transcription, add SARVAM_API_KEY from [Sarvam](https://dashboard.sarvam.ai/). Keep all credentials server-side. Set provider spending limits. VOICE_DAILY_LIMIT defaults to 500 speech requests across the deployment per UTC day. A single guided turn can use multiple requests. This request limit cannot guarantee a spending cap.
4. Deploy or redeploy after changes. Visit /api?action=config on the new domain. Both accounts and voice should be true. This checks configuration presence only.
5. Use HTTPS. Allow the microphone. The tutor speaks first. Green waves mark the learner's turn. Three seconds without a reply triggers one repeat. In checked practice, a second silence pauses on that phrase. In unchecked practice two consecutive skipped phrases pause the microphone. Speech can continue for up to 16 seconds with a one-second end pause. Pause, leaving the tab, or opening recordings releases the conversation microphone. Test silent turns, long replies and returning to the same account.

## Storage and privacy

Without Redis only temporary name-based practice is available. Without cloud voice, playback uses device speech voices and captions. The interface stays in English. The tutor models the phrase in English and explains it in Telugu. No API key is needed for browser speech. Individual speech engines may process prompts remotely.

Signed-in learners can opt into saving replies before starting. Saved replies and manual recordings stay in Redis until deleted. Voice clips use space quickly. Monitor usage and backups. The old private site's accounts and recordings are not copied. Sessions expire after 24 hours. There is no password recovery. Select the main word-check button to send spoken turns to Sarvam AI, or select practice without checks for local sound detection. Background noise can trigger a turn. Optional word checking sends reply audio to Sarvam, including for guests who select it. Mittu compares the English transcript with the model phrase. A mismatch stays on the same phrase and triggers slower guidance. Telugu reading aids are approximate. Say pause or repeat to control practice. A word that is itself the target takes priority over commands. Empty results and failed requests never count as correct. It does not grade pronunciation or answer arbitrary questions. Recognition may miss accents or background speech.

Before inviting children or launching at scale, establish consent, retention and deletion procedures, configure Vercel firewall and quotas, and test real devices, traffic and storage capacity.

## Development

No third-party npm dependencies. Run npm test for simulated accounts, all guidance sequences and mocked cloud services. Use vercel dev with local environment variables for full-stack development. Do not commit credentials. The public HTML contains the curriculum. The API uses Sarvam Bulbul v3 and Saaras v4.
