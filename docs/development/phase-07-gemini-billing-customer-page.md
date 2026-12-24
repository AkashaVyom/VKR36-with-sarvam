# Phase 07: Gemini, billing and the customer page

## Gemini key

1. Create a key in Google AI Studio.
2. Add it as `GEMINI_API_KEY` in `backend/.env` on your laptop, or in Render > Environment. Then restart the backend.
3. Never put it in code, GitHub or chat.

In AI agent > Settings, choose Automatic (Gemini first, then Sarvam if Gemini fails), Gemini only or
Sarvam only. The daily limit counts both. `GEMINI_MODEL` and `GEMINI_TTS_MODEL` choose the models.

Google's pricing page says content sent on the **free tier is used to improve Google's products**, and paid-tier
content is not. Use the free tier for testing, and the paid tier once real customers speak to the agent.

## Billing

- New sale: discount, then cash, UPI, card, bank transfer or cheque. One bill can be split between them.
- Cash shows the change to give back. UPI shows a QR code with the amount filled in.
- A bill can be left partly unpaid only when a customer is chosen. It then appears in Billing & dues > Customer dues.
- Collect dues from the bill, undo a wrong payment, print the bill, and see each day's collection by method.
- Reversing a sale returns the stock and records refunds. Nothing is erased. Hand back the money yourself.

Set the shop's UPI ID in Billing & dues > Payment settings, then make a 1 rupee test payment.

**VKR36 does not take or confirm money.** UPI goes straight to the shop's UPI ID, and cards are taken on the shop's
own machine. Staff must check that the money arrived. Automatic confirmation needs a payment gateway account.
Never type a customer's card number anywhere in VKR36.

Bills are **not GST tax invoices**. GST needs an accountant's rules first.

## Customer page

AI agent > Customer page > Turn on the customer page. Share the link or print the QR code.

- Customers search products and see Available or Not available, without signing in, in Telugu, Hindi or English.
- They can speak or type to the agent, and send order requests for staff to approve.
- They never see quantities, costs, batches, product codes or other customers. If you switch on "Tell customers the
  exact quantity" in the agent Settings, the agent will say quantities here too.
- Prices and the agent can each be switched off. The page is off until you turn it on.
- Limits: requests per visitor each minute, messages per conversation, customer messages per day, the daily AI
  limit, and 3 order requests per conversation or waiting for one phone number.

Phone numbers typed by customers are not verified, so call back before you prepare an order.

## Businesses created before this version

Upgrade each one as described in `phase-05-mini-erp.md`. Sales saved earlier have no payments, so they will show as
unpaid.
