# 0019: An AI may help find the tool, if the person switches it on

22 Dec 2026. Accepted.

Badda works without a language model, and that stays so. This adds one narrow use for people who want it.

- **Off by default.** The switch is in Settings, with what is sent and to whom beside it.
- **Only when the word rules fail.** A request that Badda understands never leaves the device.
- **It may only name a tool.** The server checks the answer against its own list. Whatever the model writes, nothing else can come back, so it cannot chat, invent numbers or be used by others as a free chatbot.
- **It says so.** The page opens with "An AI picked this one. Is it right?", and a link to say no.
- **Only the typed words are sent**, at most 200 letters. Nothing is stored by us.

It runs on Cloudflare Workers AI, so there is no key to keep. The model is one line in `worker/cloudflare.ts`: `@cf/google/gemma-4-26b-a4b-it`, chosen from the list on 22 December 2026 for its price and its languages. By that list, a request of about 900 words in and one word out costs roughly 10 of the 10,000 free neurons a day, so around 1,000 requests. On the free Workers plan it then stops; on the paid plan it would be charged.

**How well it reads romanized Nepali:** on the live site on 22 December 2026 it named the right tool for 52 of 54 phrases from `data/routing-tests.json`, among them the ones that should get no tool. The two misses were "sqrt 144" (algebra, where we wanted the calculator) and "photo of my jagga" (land, where we wanted nothing). `node scripts/try-ai.mjs <address>` repeats the trial.
