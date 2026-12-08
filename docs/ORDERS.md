# Orders

Visitors can order priced products that are in stock. Payment for now is by bank transfer or on delivery; card payment is added with the payment provider.

## Setup
1. Run `db/orders.sql` once in the Supabase SQL editor (before deploying this code to an environment with a database).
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
- Staff work through **Поръчки** in the admin: New → Confirmed → Shipped → Completed, or Cancel, which returns the stock and cannot be undone. Payment is recorded separately. Each change is in the history.
- With email set up, the customer gets a confirmation when ordering and a message on confirm, ship and cancel; the team inbox gets every new order.
- The personal-data export includes orders. Erasure leaves orders untouched, because they are sales records the company has to keep.

## Not included
Card payments (needs the provider), invoices (issued in the client's accounting software), courier labels and shipping prices (Econt/Speedy integration), customer accounts.
