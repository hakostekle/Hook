STEF AI multi-provider Netlify package

Contents:
- index.html: your uploaded STEF AI interface, updated with a provider selector in Settings.
- netlify/functions/chat.mjs: secure server-side router for OpenAI, Claude and Gemini.
- netlify.toml: maps /api/chat to the Netlify Function.

IMPORTANT
1. Do not paste API keys into index.html or publish them in GitHub.
2. In Netlify > Site configuration > Environment variables, add the key(s) you have:
   OPENAI_API_KEY
   ANTHROPIC_API_KEY
   GEMINI_API_KEY
3. Redeploy after adding or changing environment variables.
4. In STEF AI, open Settings > AI services and select the provider.
5. Only configured providers will work. A missing key produces a clear message.

This package does not include API keys. API usage is separate from ChatGPT/Claude subscriptions and can incur charges depending on provider/account and usage. Check provider pricing and limits before enabling paid usage. Gemini may offer a free tier subject to eligibility, quotas and data-use terms.

Security note: API keys remain on Netlify's server, not in browser code. Before a public production launch, add Firebase ID-token verification and per-user usage limits to prevent anonymous abuse of the public endpoint.
