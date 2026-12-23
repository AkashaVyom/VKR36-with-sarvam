# Phase 06: AI agent with Sarvam voice

Open **AI Command Centre** in a business. Typing works without Sarvam. Voice needs a key.

## Turn on Sarvam

1. Create an account in the Sarvam dashboard and make an API key. Check your free credit there.
2. Add the key as `SARVAM_API_KEY`:
   - On your laptop: in `backend/.env`, then restart the backend.
   - On Render: service > Environment.
3. Never put the key in the code, GitHub or chat. If it leaks, delete it in the Sarvam dashboard and make a new one.

The microphone works on `http://localhost:3000` and on `https://` addresses only.

## What the agent does

- Answers stock and price questions in Telugu, Hindi and English
- Takes an order request: product, quantity, name and phone number, then reads it back
- Staff approve or reject each request. **Stock changes only on approval**, which also creates the sale
- Answers timings, delivery and policy questions from Shop information
- Refuses dosage and usage advice, sends possible poisoning to 108 or 112, and marks both for staff
- Saves every conversation with a short summary

## How wrong answers are prevented

- Stock and price are read from the database for each reply and placed in fixed sentences.
- Sarvam's chat model only labels what the caller wants, or rewords Shop information. A reworded answer
  containing a number that is not in the information is thrown away.
- Each business's agent can read only that business's database.

## Cost control

- Simple stock and price questions use no chat model.
- A spoken question uses 2 to 4 Sarvam requests. Each business has a daily limit in Settings, and
  `SARVAM_DAILY_LIMIT_PER_BUSINESS` is the highest it can be.
- Conversation audio is sent to Sarvam and is not stored by VKR36. The text is stored.

## Not included

Real phone calls, automatic payment-reminder calls, PDF upload for Shop information, and more than one
product in a single order request.

## Check with your own key

The automatic tests use a stand-in for Sarvam, so do these before showing customers:

- Ask for five real products by voice in Telugu, Hindi and English
- Speak with background noise, and from a phone
- Have a native speaker check the sentences in `backend/app/ai_engine/phrases.py`
- Add Telugu and Hindi names to each product under "Other names". This helps the most.

## Businesses created before this version

Upgrade each one as described in `phase-05-mini-erp.md`.
