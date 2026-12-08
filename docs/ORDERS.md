# Orders

Visitors can order priced products that are in stock. Payment for now is by bank transfer or on delivery; card payment is added with the payment provider.

## Setup
1. Run `db/orders.sql`, then `db/order-fulfilment.sql`, once each in the Supabase SQL editor (before deploying this code to an environment with a database).
2. Optional, for emails: set these in Vercel and redeploy. Without them orders still work; staff see them in the admin and contact the customer themselves.
   - `RESEND_API_KEY`: API key of the client's Resend account (the same account can provide SMTP for Supabase password emails).
   - `MAIL_FROM`: sender on a verified domain, e.g. `Конкурент Пак <orders@konkurentpack.com>`.
   - `MAIL_REPLY_TO` (optional): where customer replies go, e.g. `office@konkurentpack.com`.
   - `ORDER_NOTIFY_EMAIL` (optional): team inbox that gets a copy of every new order.

## How it works
- The cart lives in the browser (`kp_cart`, necessary storage). `/bg/cart` and `/en/cart` show it priced by the server with today's prices and stock, and hold the order form.
- Product prices are without VAT; 20% VAT is added once on the whole order. Delivery is paid to the courier at their rate.
- `POST /api/orders` re-prices the cart on the server and refuses the order if the total differs from what the customer saw, or if a product is no longer active, priced or in stock; the customer then sees the current cart. Stock is reserved in the same transaction, only at the price shown.
- Each checkout attempt has a random id, so a retried submit (lost connection, double click) returns the same order instead of a second one.
- Staff work through **Поръчки** in the admin. The list has views by next step (to confirm, to ship, unpaid, shipped), search by order number (`№ 12`), customer, ЕИК, phone, tracking number or product, bulk confirm and bulk packing lists, and keys: `/` search, `N` next order to act on, `J`/`K` older/newer order, `P` print.
- Each order page has one main button for its next step: confirm, then ship (or "ready for collection" for warehouse pickup), then complete. Shipping asks for the courier (Econt, Speedy, BOX NOW, Sameday, DHL Express, own transport or another courier) and one or more tracking numbers. The customer's courier is preselected; otherwise it is recognised from the number. Cancelling asks for a reason, returns the stock and cannot be undone; any other step can be undone from the notice or with "Една стъпка назад" (one step back).
- Payment is recorded separately, with the day it arrived. The history shows every step, who took it and whether the customer was emailed, plus team notes that customers never see. "Опис" prints an A4 packing list per order.
- Buyers get a private status page (`/bg/order/<link>`) with the steps, tracking buttons, how to pay and what they ordered. The confirmation screen and every email link to it; it is not indexed.
- With email set up, the customer gets a confirmation when ordering and a message on confirm, ship (with tracking links), ready for collection and cancel; staff can untick the email in each dialog. The team inbox gets every new order.
- The personal-data export includes orders. Erasure leaves orders untouched, because they are sales records the company has to keep.

## Not included
Card payments (needs the provider), invoices (issued in the client's accounting software), creating courier waybills and shipping prices (Econt/Speedy integration: staff create the waybill in the courier's system and paste the number), partial shipments, customer accounts.
