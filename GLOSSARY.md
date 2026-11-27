# Pops and Love

The landing page of a small Bulgarian bakery that makes cake pops to order. Visitors choose and fill a box of pops, see its price, and send it to the owners, who take every order directly.

## Language

### Pops and flavours

**Pop**:
One cake pop: a ball of sponge and buttercream dipped in chocolate, on a stick. Visitor-facing copy may say "cake pop" (bg „кейк поп“, plural „кейк попс“).
_Avoid_: ball, item, piece

**Flavour**:
One of the six flavours in the flavour guide; every pop has exactly one.
_Avoid_: variant, type, colour

**Pop size**:
How big a pop is: Mini, Classic or Large (bg „Мини“, „Класически“, „Голям“; in a sentence lower case and agreeing in number: „1 голям“, „2 големи“). Every pop has exactly one; Classic is the standard pop, and what Fill and Mix use unless the visitor picks another size. A pop takes one slot whatever its pop size.
_Avoid_: variant, portion, pop type

### Boxes

**Box**:
A gift box of one box size, filled with pops in any mix of flavours and pop sizes.
_Avoid_: cart, basket, order, bundle

**Box size**:
How many pops a box holds: an even number from 6 to 24 (6, 8, 10 … 24), set with the slider. A box opens as a box of 6.
_Avoid_: pack size, box type

**Slot**:
One place for a pop in a box.
_Avoid_: cell, well, position

**Box summary**:
The plain-text description of a full box (box size, count per flavour and pop size, box price, blank date and collect-or-delivery prompts) that the visitor sends to the owners.
_Avoid_: order, receipt, message

**Saved box**:
The box a device remembers between visits, kept for 24 hours after its last change.
_Avoid_: draft, saved cart

### Prices

**Pop price**:
The fixed price of one pop of a given flavour and pop size, VAT included. Classic is the owner's price; Mini and Large are sample prices until the owner gives them.
_Avoid_: unit price, flavour price (it depends on the pop size too)

**Sample price**:
A stand-in pop price, not yet the owner's, shown with a "sample price" marker (and any sum with one in it marked too).
_Avoid_: fake price, dummy price

**Box price**:
The price of a full box: the sum of its pops' pop prices.
_Avoid_: total, order total

**Price so far**:
The sum of the pop prices of the pops placed in a box that isn't full yet.
_Avoid_: running total, subtotal

**Classic range** (of a box size):
What an empty box shows: what it costs filled with Classic pops, from every pop the cheapest flavour's to every pop the dearest's ("€15.00–€17.40 in Classic" for a 6; one price if every flavour's Classic cost the same), never "from". Once a pop is in, the price so far takes over.
_Avoid_: from-price, starting price, base price

**Price note**:
The one line saying that prices include VAT and that delivery is extra.
_Avoid_: disclaimer, small print

**Prices confirmed**:
The state once the owner has given the real Classic prices; until then prices are not public.
_Avoid_: prices live, launch

### Notes while filling

**Undo note**:
An untimed note saying what a size change, Clear or Start over took out of the box, with Undo. It stays until the box or the step changes (moving the slider again keeps it, and works from the box it would undo to).
_Avoid_: toast, snackbar

**Box-full note**:
The note shown when a pop is added to a full box. It says to take a pop out, or offers the next box size up (two more).
_Avoid_: error, warning

### Sending

**Order channel**:
A messaging app the owners take box summaries on (Viber, WhatsApp), listed once for the whole site.
_Avoid_: contact method, messenger
