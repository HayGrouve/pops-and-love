# Pops and Love

The landing page of a small Bulgarian bakery that makes cake pops to order. Visitors choose and fill a box of pops, see its price, and send it to the owners, who take every order directly.

## Language

### Pops and flavours

**Pop**:
One of the bakery's sweets on a stick, in any of the three pop shapes: crumbled cake shaped and dipped in a coating. In copy, "cake pop" (bg „кейк поп“, plural „кейк попс“) names the round shape wherever the shape matters; marketing lines (the hero's "Cake pops, made to order", the page title) keep it for the bakery's sweets in general. Bulgarian counts any pops with „броя“ („Кутия с 12 броя“).
_Avoid_: ball, item, piece

**Flavour**:
One of the six flavours in the flavour guide; every pop has exactly one. Since 2026-12-11, in guide order: Cocoa, Vanilla, Brownie, Red velvet, Funfetti, Oreo (bg „Какао“, „Ванилия“, „Брауни“, „Червено кадифе“, „Фънфети“, „Орео“; all neuter but Ванилия). Copy describes a flavour's taste and look only, not its ingredients, until the owners give them (the bubble's "Made with" shows once they do). A saved box still holding one of the six before (Raspberry, Blueberry, Salted caramel, Strawberry & cream, Lemon; Vanilla stayed) loses those pops, with a note naming them.
_Avoid_: variant, type, colour

**Pop shape**:
Cake pop, Disc or Cakesicle, small to large (bg „Кейк поп“, „Близалка“, „Ескимо“: a noun of each gender, m, f, n; in a sentence lower case and agreeing with the number: "1 disc", "2 discs", „1 ескимо“, „2 ескимота“, „2 кейк попс“). A pop's shape also sets its size (small, medium, large). Every pop has exactly one, and takes one slot whatever its shape. Each shape has the owners' round weight (cake pop about 70 g, disc about 40 g, cakesicle about 130 g), always shown as "about", never as measured. The cake pop is the round pop the site always showed, and what Fill and Mix use unless the visitor picks another shape. While filling, the box picture draws every pop the same and the menu and the words carry the shape; on "Your box" each pop is drawn as its shape (docs/adr/0002).
_Avoid_: Mini / Classic / Large (the pop sizes before the shapes, until 2026-11-30), "size" for the shape choice, variant, pop type; „кейксикъл“, „диск“, „попсикъл“ in copy

### Boxes

**Box**:
A gift box of one box size, filled with pops in any mix of flavours and pop shapes.
_Avoid_: cart, basket, order, bundle

**Box size**:
How many pops a box holds: an even number from 6 to 24 (6, 8, 10 … 24), set with the slider. A box opens as a box of 6.
_Avoid_: pack size, box type

**Slot**:
One place for a pop in a box.
_Avoid_: cell, well, position

**Box summary**:
The plain-text description of a full box (box size, count per flavour and pop shape, box price, and the handover: the day picked, or a blank prompt to fill in) that the visitor sends to the owners.
_Avoid_: order, receipt, message

**Saved box**:
The box a device remembers between visits, with its handover, kept for 24 hours after the box's last change.
_Avoid_: draft, saved cart

### Prices

**Pop price**:
The fixed price of one pop of a given flavour and pop shape, VAT included, going up with the shape (cake pop < disc < cakesicle). The cake pop's is the owner's price; the disc's and the cakesicle's are sample prices until the owner gives them.
_Avoid_: unit price, flavour price (it depends on the pop shape too)

**Sample price**:
A stand-in pop price, not yet the owner's, shown with a "sample price" marker (and any sum with one in it marked too).
_Avoid_: fake price, dummy price

**Box price**:
The price of a full box: the sum of its pops' pop prices, plus the box's own price and minus a discount if the bakery has them (today neither: the box is included).
_Avoid_: total, order total

**Price so far**:
The sum of the pop prices of the pops placed in a box that isn't full yet.
_Avoid_: running total, subtotal

**Cake pop range** (of a box size):
What an empty box shows: what it costs filled with cake pops, the shape Fill and Mix start on, from every pop the cheapest flavour's to every pop the dearest's ("€15.00–17.40 with cake pops" for a 6; one price if every flavour's cake pop cost the same), never "from". Once a pop is in, the price so far takes over.
_Avoid_: from-price, starting price, base price

**Price note**:
The one line saying that prices include VAT and when you hear what delivery costs.
_Avoid_: disclaimer, small print

**Not sold**:
A flavour the bakery doesn't make in some pop shape. The builder doesn't offer it. Today every pair is sold.
_Avoid_: disabled, out of stock

**Owner fact**:
Something only the owners can say (an allergen, an address, a day off), kept in lib/facts.ts, or in lib/rules.ts if the site works with it: known once they have said it, unknown until then. An unknown one is never shown as if it were true.
_Avoid_: setting, config, placeholder

**Read-back**:
All the owner facts that are known, in short sentences with worked-out sums, sent to the owners to say yes to before launch (`pnpm facts --readback`). A yes is to one version of the answers; any later change needs a new one.
_Avoid_: summary, confirmation, export

### Notes while filling

**Undo note**:
An untimed note saying what a size change, Clear or Start over took out of the box, with Undo. It stays until the box or the step changes (moving the slider again keeps it, and works from the box it would undo to).
_Avoid_: toast, snackbar

**Box-full note**:
The note shown when a pop is added to a full box. It says to take a pop out, or offers the next box size up (two more).
_Avoid_: error, warning

### Sending

**Handover**:
The day the visitor wants their box, optional, picked on "Your box" and sent in the box summary. The earliest day is the lead time from today; days the bakery is closed (and, when collecting is the only way, days without pickup hours) can't be picked. Whether they collect it or have it delivered is settled with the owners in the chat: "Your box" asked until 2026-12-13, and a saved box's answer from then is ignored.
_Avoid_: checkout, delivery details, booking

**Order channel**:
A messaging app the owners take box summaries on (Viber, WhatsApp), listed once for the whole site.
_Avoid_: contact method, messenger
