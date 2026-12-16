# Putting in the owners' answers

For the person who has the answers. Work down the list. You don't need to read any other code.

1. Make a branch.
2. Go question by question. Each answer goes into one of two files, usually on one line:
   - [lib/rules.ts](../lib/rules.ts): what the site works with. Prices, shapes and their weights, boxes, charges, VAT, lead time, contacts.
   - [lib/facts.ts](../lib/facts.ts): everything else.
3. Run `pnpm facts`. It shows what is done, what is missing, answers that can't be right (PROBLEM), and words on the site that an answer makes
   untrue (words). It can't see every wrong number: step 6 can.
4. Run `pnpm check`. It runs everything in order: types, lint, logic tests, a build with your answers, browser tests. It takes a while, and goes
   on after a failure, so the end of it lists all that failed. Something did? See "Tests that fail on purpose" below.
5. Open a pull request.
6. **Read it back.** First `git fetch origin main`. Then `pnpm facts --readback` prints every answer in plain Bulgarian sentences, with
   worked-out sums. Its first part lists everything visitors will see change: "now → new".
   - Read it yourself. Then read `pnpm facts --readback --en` too: the English words visitors will see are only there.
   - Send the owners the Bulgarian one and wait for their yes. Something is wrong? Correct it and send it again.
   - Once they say yes, write that down, with the version at the end of the read-back and the day they said it, and commit it:
     `pnpm facts --yes 1a2b3c4d 2027-01-31`. A later change to any answer needs a new read-back and a new yes.
   - A PROBLEM stops the read-back. Words to change don't: they can wait until after it.
   - The owners can't open a page that isn't live yet. Give them the pull request's preview: `pnpm facts --readback --preview URL` puts it
     in front of each new page's address. The preview asks for a Vercel login, so send a share link (Vercel, the preview, Share).
   - Once there are terms, the read-back asks the owners to put the key terms in every order confirmation in the chat: the company, the
     pops, the final price, the date and how it is collected or delivered, the advance payment, that the right of withdrawal doesn't
     apply, and the terms' link. A web page isn't a durable medium; the chat message is.
7. `pnpm facts --launch` must pass before launch: questions 1–22 done, nothing wrong, no words left to change, nothing left to be sure of,
   the owners' yes, and the terms checked once their answers are in (below).

## How to fill a field

- `unknown` → `known(the answer)`. The examples below show the form. They are made up: never leave one in as an answer. Every one is tested,
  so it works as it stands. A block that says "or" is another possible answer.
- `unconfirmed(x)` → `known(x)`. The site already shows `x`. If the owners gave something else, write theirs instead of `x`. That is all:
  every page, total and test reads it from there.
- Words for visitors: `{ bg: '…', en: '…' }`. Write both. Bulgarian uses „ти“.
- Money is whole cents: €3.50 is `350`. Dates: `2027-01-31`. Times: `09:00`.
- They answered for some flavours only? Fill those. The rest stay `unknown`.
- Not sure what they meant? Leave it `unknown` and ask. Never guess, above all for allergens.
- Changed words on the home page or the privacy page? Change its date in `lib/site.ts` `CONTENT_UPDATED`. Put in answers a page shows (below)?
  Change `CONTENT_UPDATED.answers` to today: it is those pages' date in the sitemap. The terms carry the day they were checked.

## Tests that fail on purpose

Some tests hold today's answers or words, so nothing changes by accident. This is all of them. Anything not here should pass.

| What you changed | What fails | What to do |
| --- | --- | --- |
| A value in `lib/rules.ts` (questions 1, 2, 3, 4's weights, 5, 6, 7, 12, 18) | `tests/logic/live-rules.spec.ts` | Compare each number with the owners' answer once more, then write it there. |
| `box.summary` in a dictionary (the message to the owners) | `tests/logic/box-text.spec.ts`, the two "Box of 12" tests | Write the new line there. |
| Other `box` words (buttons, labels, messages) | `tests/logic/box-text.spec.ts` | Write the new words there. |
| The privacy notice's words | `tests/box-page.spec.ts`, `tests/logic/privacy.spec.ts` or `tests/logic/seo.spec.ts` | Write the new sentence there. |
| A page's description, now over 155 characters | `tests/logic/seo.spec.ts` | Make it shorter. |
| `allergens` in `lib/facts.ts` (question 9) | `tests/logic/facts.spec.ts` "the owners' label", `tests/fact-pages.spec.ts` "the allergens: a section of the ordering page" | Compare the list with the owners' label once more, then write it there, and the sentences the ordering page now shows. |

Confirming what the site already shows (`unconfirmed(…)` → `known(…)`), and every other answer in `lib/facts.ts`, fails no test.

Anything else failed? First check for a typing mistake: `pnpm facts` must show no PROBLEM, and `pnpm check` no wrong types. If both are clean,
the site can't follow that answer yet. Don't change the test: give the answer and the test's name to whoever writes the code.

"Page" below names the pages that show these answers, in both languages: the ordering (`/bg/ordering`), terms (`/bg/terms`) and about
(`/bg/about`) pages. Each comes on by itself once the answers it needs are in, with its link in the footer, the sitemap and search data; until
then its address is a 404 and nothing links to it. The last line of `pnpm facts` says which page waits for what. The allergens (question 9)
are a section of the ordering page since 2026-12-14, not a page of their own: `/bg/allergens` is a 404 like any unknown address.
Questions 12, 13 and 14 also reach "Your box": the date picker follows them by themselves. "Your box" doesn't ask how the box is got
(since 2026-12-13): the owners settle collecting or delivery in the chat.

## The terms' check

The terms page is the one page that needs more than answers. Its words are ours, from the standard rules for distance sales, so it stays off
until someone has checked it, even with all its answers in, and `pnpm facts --launch` fails until then. Every legal question we couldn't
settle ourselves is in one list for the lawyer: [docs/lawyer-checklist.md](lawyer-checklist.md). Send it with the read-back.

1. Put in its answers (questions 7, 13, 14, 15, 16, 19). The read-back lists the terms with "IMPORTANT".
2. The owners and a lawyer read the whole page, marked as a draft, in both languages, and go through the checklist. To show the page before
   the check, set `FACTS` to `terms-draft` for the branch's previews (`vercel env add FACTS preview <branch>`) and redeploy, or locally run
   `FACTS=terms-draft pnpm build && FACTS=terms-draft pnpm start`. `FACTS` works only off Vercel or on a Vercel preview, so the draft can't
   reach visitors. The page prints cleanly, so a PDF of it can go to the lawyer too.
3. Once they say it's right, change `termsChecked` in `lib/rules.ts` from `unknown` to
   `known({ by: 'Name Surname, lawyer', date: '2027-01-31', answers: '1a2b3c4d' })`. The date is the day of the check; the terms show it as
   theirs. `answers` is the code on the last line of `pnpm facts` ("The terms' answers: …"): it stands for the answers they checked.
4. A later change to any of those answers (questions 7 and 13–20, the contacts and order channels too) gives a new code: the terms go off
   the site, the read-back says they changed since the check, and `pnpm facts --launch` fails until someone checks them again and the new
   code and date are written in.

## 1. Cake pop prices

- **BG** Колко струва един кейк поп от всеки вкус?
- **EN** What does one cake pop cost, in each flavour?
- **Answered** 2026-12-10: €2.50 for every flavour (`owner(250)` in `lib/rules.ts`). It covers the six flavours since 2026-12-11 (cocoa, vanilla, brownie, red velvet, funfetti, oreo). Ask again only if a flavour or the price changes.
- **If unclear** Is this the round cake pop, and is it the price of one?
- **Edit** `lib/rules.ts` `prices`: each cake pop's `asked(…)` becomes `owner(…)`, with their number if it is different.

```ts
// lib/rules.ts
prices: {
  oreo: { cakepop: owner(250), disc: sample(310), cakesicle: sample(370) },
},
```

- **On the site** The menu, every total, the message to the owners, the search data.
- **Check** The menu's prices; a full box's total by hand.

## 2. Disc and cakesicle prices

- **BG** Колко струват близалката и ескимото за всеки вкус?
- **EN** What do the disc and the cakesicle cost, for each flavour?
- **If unclear** Get 12 numbers (6 flavours × 2 shapes), or "the same for all flavours".
- **Edit** `lib/rules.ts` `prices`: each `sample(…)` becomes `owner(…)`, with the real cents.

```ts
// lib/rules.ts
prices: {
  oreo: { cakepop: owner(250), disc: owner(310), cakesicle: owner(370) },
},
```

- **On the site** The real prices. Every "sample price" mark goes away by itself.
- **Check** No "sample price" left on the site.
- **Forces a decision** A shape that isn't made at all is question 3, not a price of 0.

## 3. All flavours in all shapes

- **BG** Правите ли и шестте вкуса и в трите форми?
- **EN** Do you make all six flavours in all three shapes?
- **If unclear** Go through a table of 6 × 3: yes or no in each place.
- **Edit** `lib/rules.ts` `pairs`: all made: `unconfirmed(` → `known(`. One isn't: list what is. Its price can stay in the table; nothing uses it.

```ts
// lib/rules.ts
pairs: known({
  cocoa: everyShape,
  vanilla: everyShape,
  brownie: everyShape,
  redvelvet: everyShape,
  funfetti: everyShape,
  oreo: everyShape,
}),
```

```ts
// lib/rules.ts, or
pairs: known({
  cocoa: everyShape,
  vanilla: everyShape,
  brownie: everyShape,
  redvelvet: everyShape,
  funfetti: everyShape,
  oreo: ['cakepop', 'disc'],
}),
```

- **On the site** The menu leaves that shape out. Fill and Mix don't use it. A box someone saved earlier loses those pops, with a
  short note saying so. Search data leaves out a flavour with no cake pop.
- **Check** Open that flavour in the menu on a phone and on a computer: two shapes side by side, no gap.
- **Forces a decision** *No discs, or no cakesicles, at all*: leave the shape out of all six. The builder handles it, and drops the shape
  from "Fill and mix with" (with one shape left, that choice goes away, and the words say "flavours" instead of "flavours and shapes").
  *A flavour with no cake pop*: the number of flavours in the page's description and opening words follows by itself. The pictures don't: the
  flavours part of the page still shows that flavour as a round pop. Ask the owners if that's all right.
  *No cake pops at all*: not supported. The builder starts from the cake pop. `pnpm facts` says so; it needs new code.

## 4. Sizes and weights

- **BG** Верни ли са размерите: кейк поп 3,8 см, близалка 6,5 см, ескимо 5 × 8 см (без клечката)? Колко тежи приблизително всяка форма?
- **EN** Are the sizes right: cake pop 3.8 cm, disc 6.5 cm, cakesicle 5 × 8 cm (without the stick)? About how much does each shape weigh?
- **Answered** 2026-12-13, the weights only: about 70 g a cake pop, 40 g a disc, 130 g a cakesicle (`shapeWeights` in `lib/rules.ts`). The
  sizes are still open: a weight is no measurement, so `shapeSizes` stays `unknown` until someone measures with a ruler.
- **If unclear** Ask for width and height of the coated part, measured with a ruler. Weights: one pop, roughly, in whole grams.
- **Edit** `shapeSizes`, then `shapeWeights` in `lib/rules.ts`.

```ts
// lib/facts.ts
shapeSizes: known({ cakepop: { widthCm: 3.8 }, disc: { widthCm: 6.5 }, cakesicle: { widthCm: 5, heightCm: 8 } }),
```

```ts
// lib/rules.ts
shapeWeights: known({ cakepop: 70, disc: 40, cakesicle: 130 }),
```

- **On the site** The sizes: only the menu's pictures, which are drawn to scale. The weights: in the menu under each shape's price ("about
  70 g", „около 70 г“), and in the search data with the cake pop's price. Always "about": they are the owners' round numbers.
- **Check** If the disc is more than 0.5 cm wider or narrower than its drawing, `pnpm facts` says so. Then change the numbers in
  `scripts/shape-thumbs.mjs` and run it. The other two: compare by eye. The weights: whole grams, 10 to 500, or `pnpm facts` says so;
  open a flavour on a 320 px phone, in Bulgarian: each weight on one line.

## 5. Box sizes and mixing

- **BG** Предлагате ли кутии с четен брой от 6 до 24? Може ли в една кутия да има различни форми и колко се събират?
- **EN** Do you offer boxes with any even number from 6 to 24? Can one box hold different shapes, and how many fit?
- **If unclear** Which is the biggest box? Do 24 cakesicles fit in it?
- **Edit** `lib/rules.ts` `boxes`, then `shapesMixInOneBox`.

```ts
// lib/rules.ts
boxes: known({ smallest: 6, largest: 24 }),
```

```ts
// lib/facts.ts
shapesMixInOneBox: known(true),
```

```ts
// lib/rules.ts, or
boxes: known({ smallest: 6, largest: 18 }),
```

- **On the site** The size slider, the box pictures, "6 to 24" in the words: all follow.
- **Check** Both ends of the slider.
- **Forces a decision** *A smaller biggest box* (say 18): one number, as above. A bigger box someone saved in the last 24 hours becomes a box
  of 18, its newest pops come out, and a note says so. *Bigger than 24*, or *only some sizes* (6, 12, 24): new pictures and new code.
  *Shapes can't be mixed*, or *each shape has its own limit*: new code in `lib/box.ts` `addPop`. `pnpm facts` stays red after
  `known(false)` until that is written.

## 6. Box price and discounts

- **BG** Влиза ли кутията в цената? Има ли отстъпки?
- **EN** Is the box included in the price? Are there discounts?
- **If unclear** How much is the box, and does it depend on its size? A discount from how many pops, on what, how big?
- **Edit** `lib/rules.ts` `charges`. The box: 0 when it is included, one amount, or an amount for **every** size. Discounts: a percentage
  or an amount, from how many pops.

```ts
// lib/rules.ts
charges: known({ box: 0, discounts: [] }),
```

```ts
// lib/rules.ts, or
charges: known({ box: 150, discounts: [{ from: 12, percent: 5 }] }),
```

```ts
// lib/rules.ts, or
charges: known({
  box: { 6: 100, 8: 100, 10: 100, 12: 150, 14: 150, 16: 150, 18: 200, 20: 200, 22: 200, 24: 200 },
  discounts: [{ from: 12, cents: 200 }],
}),
```

- **On the site** Nothing, when the box is included. Otherwise lines for the pops, the box and the discount over the total and in the
  message, and every full box's price.
- **Check** A full box: the lines add up to the total. While a box isn't full it shows only its pops.
- **Forces a decision** *The discount is for several boxes, or for a first order*: the site prices one box. Put it in words in the order
  information, or it needs new code. *Free delivery from some price up* is question 14.

## 7. VAT

- **BG** Регистрирани ли сте по ДДС? С ДДС ли са цените?
- **EN** Are you VAT-registered? Do the prices include VAT?
- **If unclear** Is there a VAT number (BG…)? Are these the prices the customer pays in the end?
- **Edit** `lib/rules.ts` `vat`.

```ts
// lib/rules.ts
vat: known('included'),
```

```ts
// lib/rules.ts, or
vat: known('not registered'),
```

- **On the site** "Prices include VAT", "VAT included" on the order and in the message.
- **Check** The price line, the order and the message, in both languages.
- **Forces a decision** *Not VAT-registered*: the words become "Final prices" and VAT is named nowhere. Question 19's VAT number is then `'none'`.
  *Registered, but prices are without VAT*: don't publish those. Prices to consumers must be final: add VAT to every price.

## 8. Ingredients

- **BG** Прегледайте съставките на всеки вкус и ги поправете.
- **EN** Check the ingredients of each flavour and correct them.
- **If unclear** Ask for the full list as it is on the label, most first, for sponge, cream, coating and decoration.
- **Edit** `ingredients`, one per flavour. Until then the bubbles say nothing of ingredients: their `flavours.items.<flavour>.made`
  is empty, so no "Made with" shows. With the answer, give each flavour's short list there in both dictionaries (the bubble shows it
  by itself), and check `.body` still holds.

```ts
// lib/facts.ts
ingredients: {
  oreo: known({
    bg: 'захар, пшенично брашно, бял шоколад (с лецитин от соя), масло, яйца, какао',
    en: 'sugar, wheat flour, white chocolate (with soya lecithin), butter, eggs, cocoa',
  }),
},
```

- **On the site** Only the bubbles' "Made with", once given there. No page shows the full lists (since 2026-12-14 the allergens are one
  statement for every pop, question 9).
- **Check** Read every bubble in both languages. Does anything in the full list bring an allergen that question 9 doesn't name? `pnpm facts`
  says "be sure" when it finds one.
- **Still a launch blocker**, though no page shows them: `pnpm facts` checks the one allergen list (question 9) against every flavour's
  ingredients, and can't until they are in.

## 9. Allergens

- **BG** Кои алергени има в кейк попсовете, близалките и ескимата, във всеки вкус? Какви следи може да има?
- **EN** Which allergens are in the cake pops, discs and cakesicles, in every flavour? What traces may there be?
- **Answered** 2026-12-14, from the owners' product label (the "Mix" box, vanilla and chocolate): gluten (wheat), eggs, milk, soy (soy
  lecithin in the chocolate), and "may contain traces of nuts". The label is of two flavours; the user chose to publish it as true of every
  flavour and shape, with a line asking anyone with an allergy to ask before ordering. A flavour that brings something else (nuts in it,
  say) makes this one list wrong: ask whenever a flavour or a recipe changes.
- **If unclear** Always ask. Which flour (wheat?), which nuts, what is in the chocolate (soya lecithin, milk), what else is made in the
  kitchen? "The usual" is not an answer. No answer about traces is not "no traces".
- **Edit** `allergens`: one list for every pop, whatever its flavour and shape. `contains` is what is in the recipe. `traces` is required: `[]`
  only if they said there are none. Name the grain and the nut: `gluten:wheat`, `nuts:almonds`. All the words are in the comment in
  `lib/facts.ts`. A flavour's ingredients (question 8) name something this list doesn't (soya lecithin, no soya)? `pnpm facts` says "be
  sure", and the launch stops until it is added, or `why` says why it isn't there.

```ts
// lib/facts.ts
allergens: known({ contains: ['gluten:wheat', 'eggs', 'milk', 'soybeans'], traces: ['nuts'] }),
```

```ts
// lib/facts.ts, or
allergens: known({
  contains: ['gluten:wheat', 'eggs', 'milk'],
  traces: [],
  why: { soybeans: 'the bakery uses sunflower lecithin (photo of the packet)' },
}),
```

- **On the site** The ordering page, in its "Allergens" section (`/bg/ordering#allergens`), in the law's order with the names in bold:
  „Всички вкусове във всяка форма (кейк поп, близалка и ескимо) съдържат глутен (пшеница), яйца, соя и мляко. Може да съдържат следи от
  ядки.“, then how to ask before ordering. The shapes in brackets are those made (question 3), in their words from the dictionaries.
  The box's last step („Полезно: Алергени“) and the flavours link there. It shows once this is known and the ordering page is there.
- **Check** Read it back to the owners before publishing. This one can hurt someone.

## 10. Claims

- **BG** Вярно ли е: ръчна изработка, приготвени за деня на поръчката?
- **EN** Is it true: handmade, baked for the day of the order?
- **Only if the site says it again** Madagascan vanilla. Since 2026-12-11 the site doesn't say it, so it stays `unknown` and `pnpm facts`
  doesn't ask for it; a sentence that says it makes it a question again.
- **Answered** Handmade, 2026-12-16. Baked for the day of the order: still to ask. Real chocolate, 2026-12-14: the owners' product label names couverture (dark 52 %, milk 40 %, white 26 %).
- **If unclear** Real chocolate means cocoa butter, not a cocoa-flavoured coating. Ask for a photo of the packet.
- **Edit** `claims`, each `known(true)` or `known(false)`.

```ts
// lib/facts.ts
claims: {
  madagascanVanilla: known(true),
  realChocolate: known(true),
  handmade: known(true),
  bakedForTheDay: known(true),
},
```

- **On the site** In both dictionaries. `pnpm facts` finds the words.
- **Check** For a false claim, `pnpm facts` lists every place that still says it, in both languages, and the launch waits until they are gone. The
  answer stays `known(false)`.
- **Forces a decision** *Not real chocolate*: it isn't chocolate anywhere, so "white chocolate" or "dark chocolate" goes too.
  "Chocolate-flavoured" („с вкус на шоколад“) is fine, and so is a colour ("milk-chocolate brown", „с цвят на млечен шоколад“). The
  short lists in the bubbles (question 8) change with it. Tests that hold a sentence you rewrote need the new one.

## 11. Storage and shelf life

- **BG** Как се съхраняват и колко дни са годни?
- **EN** How should they be kept, and for how many days?
- **Ask again** (2026-12-15) How long do the pops keep in the fridge, and from which day does that count? Until then the page gives one time, 3 days.
- **If unclear** Fridge or room? How many degrees? Counted from baking or from pickup? The same for all shapes?
- **Edit** `storage` (words), `shelfLifeDays` (a number; the shortest, if shapes differ).

```ts
// lib/facts.ts
storage: known({ bg: 'В хладилник, между 2 и 6 °C.', en: 'In the fridge, between 2 and 6 °C.' }),
```

```ts
// lib/facts.ts
shelfLifeDays: known(3),
```

- **On the site** Page: the ordering page.
- **Check** The words and the number agree: a number of days only in `shelfLifeDays`, the freezer's time in the words.

## 12. Lead time, urgent orders, days off

- **BG** Колко дни предварително се поръчва? Приемате ли спешни поръчки? Кога не работите?
- **EN** How many days ahead should people order? Do you take urgent orders? When are you closed?
- **Answered** Closed on 24, 25 and 31 December and 1 January, 2026-12-16. Ask again before the next holidays.
- **If unclear** Working days or all days? Which weekdays, which dates this year?
- **Edit** `lib/rules.ts` `leadDays`. Then `urgentOrders`, `closedWeekdays`, `closedDates` in `lib/facts.ts`: `known([])` for none.

```ts
// lib/rules.ts
leadDays: known(5),
```

```ts
// lib/facts.ts
urgentOrders: known({ possible: true, note: { bg: 'Обади се, преди да поръчаш.', en: 'Call before you order.' } }),
```

```ts
// lib/facts.ts
closedWeekdays: known(['sun']),
```

```ts
// lib/facts.ts
closedDates: known([{ from: '2027-01-01', to: '2027-01-03' }]),
```

```ts
// lib/facts.ts, or
urgentOrders: known({ possible: false }),
```

```ts
// lib/facts.ts, or
closedWeekdays: known([]),
```

```ts
// lib/facts.ts, or
closedDates: known([]),
```

- **On the site** "Order at least 5 days ahead", everywhere, in both languages. On "Your box" the date picker starts that many days from today.
  Days off and closed dates can't be picked there: "We're closed that day", and that the date won't go in the message. Page: all four on the
  ordering page; past dates drop off at the next deploy.
- **Check** How to order, the line under the date on "Your box", and a closed day picked there.
- **Forces a decision** *Working days*, *the same day*, or *a different time for big orders*: the sentence says plain days. Change the sentence in the
  dictionaries: `how.steps[1].body`, `box.finish.orderAhead`.

## 13. Pickup

- **BG** Откъде се взимат поръчките, в кои дни и часове? Да се вижда ли адресът на сайта?
- **EN** Where are orders picked up, on which days and at what times? Should the site show the address?
- **If unclear** The city at least. If the address is a home, ask again whether they want it public.
- **Edit** `pickup`. No address on the site: leave `address` out. Don't write it here at all. No fixed hours: `'by appointment'`.

```ts
// lib/facts.ts
pickup: known({
  city: { bg: 'София', en: 'Sofia' },
  hours: { mon: [{ from: '10:00', to: '13:00' }, { from: '14:00', to: '18:00' }], sat: [{ from: '10:00', to: '14:00' }] },
}),
```

```ts
// lib/facts.ts, or
pickup: known({
  city: { bg: 'София', en: 'Sofia' },
  address: { bg: 'ул. „Роза“ 1', en: '1 Roza Street' },
  hours: 'by appointment',
  note: { bg: 'Пиши ни един ден по-рано.', en: 'Message us the day before.' },
}),
```

```ts
// lib/facts.ts, or
pickup: known('none'),
```

- **On the site** "Your box": with no delivery, days without pickup hours can't be picked (`'by appointment'`: any open day). Page: the
  ordering page, with the city, address and hours; with question 15 it makes that page appear. The address shows only if it is written here.
- **Check** `pnpm facts` says if there are hours on one of question 12's days off.
- **Forces a decision** *No pickup*: `known('none')`. `pnpm facts` lists the words that still offer it.

## 14. Delivery

- **BG** Докъде доставяте, как и колко струва?
- **EN** Where do you deliver, how, and what does it cost?
- **If unclear** Own car or courier? One price per city? Do they survive a courier in summer?
- **Edit** `delivery`: one zone per price. No charge: `cents: 'free'`. Agreed each time: `cents: 'agreed'`.

```ts
// lib/facts.ts
delivery: known({
  how: { bg: 'С куриер на следващия ден.', en: 'By courier, the next day.' },
  zones: [{ id: 'bulgaria', name: { bg: 'цялата страна', en: 'the whole country' }, cents: 'agreed' }],
}),
```

```ts
// lib/facts.ts, or
delivery: known({
  how: { bg: 'С наша кола.', en: 'By our own car.' },
  zones: [
    { id: 'centre', name: { bg: 'център', en: 'the centre' }, cents: 500, freeFromCents: 4000 },
    { id: 'rest', name: { bg: 'останалите квартали', en: 'the other districts' }, cents: 800 },
  ],
}),
```

```ts
// lib/facts.ts, or
delivery: known('none'),
```

- **On the site** Page: the ordering page, each zone with its price. Today one
  sentence says that people hear the price when they order (`delivery` at the top of both dictionaries). It is
  true for any answer but "no delivery", so it stays as it is. No prices in these sentences: the home page shows prices only in the box part.
- **Check** The sums in the read-back. Free delivery from some price up: `freeFromCents`.
- **Forces a decision** *No delivery*: `known('none')`. "Your box" then lets only days with pickup hours be picked (question 13).
  `pnpm facts` lists the words that still offer delivery. Three of them are that one sentence:
  in both dictionaries take out `const delivery = …` and every `${delivery}`, with the space before it. Then reword the rest on the list.

## 15. Payment and advance payment

- **BG** Как се плаща и искате ли аванс (предплащане)?
- **EN** How do people pay, and do you ask for an advance payment?
- **If unclear** How much, when, and is it given back if the order is cancelled? If they call it капаро, ask whether they mean a
  deposit kept when the customer cancels (ЗЗД art. 93): the pages say „аванс“ unless they do.
- **Edit** `payment`. The ways to pay are the words in the examples.

```ts
// lib/facts.ts
payment: known({
  methods: ['cash', 'bank-transfer'],
  deposit: { percent: 50 },
  how: { bg: 'Авансът – по банков път, останалото – при вземане.', en: 'The advance by bank transfer, the rest on collection.' },
}),
```

```ts
// lib/facts.ts, or
payment: known({
  methods: ['cash', 'card', 'revolut', 'cash-on-delivery'],
  deposit: { cents: 1000 },
  how: { bg: 'Авансът – с Revolut, останалото – при получаване.', en: 'The advance by Revolut, the rest on delivery.' },
}),
```

```ts
// lib/facts.ts, or
payment: known({ methods: ['cash'], deposit: 'none', how: { bg: 'При вземане.', en: 'On collection.' } }),
```

- **On the site** Page: the ordering and terms pages.
- **Check** It agrees with question 16. `pnpm facts` finds cash on delivery with no delivery. A deposit bigger than the cheapest box gets a
  note in the read-back. Never put an IBAN here: the owners send it themselves.

## 16. Cancelling, changing the date, complaints

- **BG** До кога може да се откаже поръчка или да се смени датата? Какво се прави при оплакване?
- **EN** Until when can an order be cancelled or moved? What happens with a complaint?
- **If unclear** How many days before, and what happens to the advance payment? Who do people write to?
- **Edit** `afterOrdering`.

```ts
// lib/facts.ts
afterOrdering: known({
  cancel: { bg: 'До 3 дни преди датата.', en: 'Up to 3 days before the date.' },
  changeDate: { bg: 'До 3 дни преди датата, ако има място.', en: 'Up to 3 days before the date, if there is room.' },
  complaints: { bg: 'Пиши ни на имейла до края на деня.', en: 'Email us by the end of the day.' },
}),
```

- **On the site** Page: the ordering page, and the terms (cancelling, changing the date, complaints).
- **Check** It doesn't take away what the law gives people. If unsure, ask someone who knows.

## 17. Replies and confirming

- **BG** Кой отговаря, колко бързо и кога една поръчка е потвърдена?
- **EN** Who replies, how fast, and when is an order confirmed?
- **If unclear** Is it confirmed after a reply, or after the advance payment? Do they reply at weekends?
- **Edit** `replies`.

```ts
// lib/facts.ts
replies: known({
  who: { bg: 'Мария', en: 'Maria' },
  howFast: { bg: 'До края на работния ден.', en: 'By the end of the working day.' },
  confirmedWhen: { bg: 'Когато получим аванса.', en: 'When we have the advance payment.' },
}),
```

- **On the site** Page: the ordering page; when an order is confirmed is in the terms too.
- **Check** It is a promise they can keep in a busy week.

## 18. Contacts

- **BG** Верни ли са телефонът (с Viber и WhatsApp), имейлът, Instagram и TikTok?
- **EN** Are the phone (with Viber and WhatsApp), the email, Instagram and TikTok right?
- **If unclear** Send a message to that number on both apps and see who answers.
- **Edit** `lib/rules.ts` `contacts` and `channels`: right: `unconfirmed(` → `known(`. Wrong: write theirs. The phone as `+359` and nine digits (a
  mobile: Viber and WhatsApp open on it); Instagram and TikTok without the @.

```ts
// lib/rules.ts
contacts: known({ phone: '+359888123456', email: 'hello@popsandlove.com', instagram: 'popsandlovee', tiktok: 'popsandlovee' }),
```

```ts
// lib/rules.ts
channels: known(['viber', 'whatsapp']),
```

```ts
// lib/rules.ts, or
channels: known(['viber']),
```

- **On the site** The call section, the footer, the Send buttons, the privacy notice, the search data.
- **Check** Tap every one of them on a phone.
- **Forces a decision** *Not on Viber*, or *not on WhatsApp*: take it out of `channels`. Its button, link and privacy words go by themselves.

## 19. Company details

- **BG** Име на фирмата, ЕИК, адрес на регистрация, ДДС номер?
- **EN** Company name, EIK, registered address, VAT number?
- **If unclear** Look it up in the Trade Register by its EIK and send them what you found.
- **Edit** `company`. The English name is the Bulgarian one in Latin letters. No VAT number: `'none'`.

```ts
// lib/facts.ts
company: known({
  name: { bg: '„Сладка роза“ ЕООД', en: 'Sladka Roza EOOD' },
  eik: '123456786',
  address: { bg: 'София, ул. „Роза“ 1', en: '1 Roza Street, Sofia' },
  vatNumber: 'BG123456786',
}),
```

- **On the site** Page: a company line in every page's footer, the seller in the terms.
- **Check** `pnpm facts` checks the EIK's last digit, and that the VAT number is BG and the EIK and agrees with question 7.
- **Forces a decision** *No company yet* (a private person): stop. They may not sell food without one. Leave it `unknown`.

## 20. BFSA registration

- **BG** Имате ли регистрация в БАБХ? Какъв е номерът?
- **EN** Do you have a BFSA (food safety agency) registration? What is its number?
- **If unclear** Ask for a photo of the certificate.
- **Edit** `bfsaRegistration`.

```ts
// lib/facts.ts
bfsaRegistration: known('2210123'),
```

- **On the site** Page: the terms.
- **Check** The number against the photo.
- **Forces a decision** *Not registered*: stop the launch. Leave it `unknown`.

## 21. Data controller

- **BG** Кой отговаря за личните данни и колко време пазите съобщенията?
- **EN** Who is responsible for personal data, and how long do you keep messages?
- **If unclear** Usually the company from question 19. Do they ever delete old chats?
- **Edit** `dataController`.

```ts
// lib/facts.ts
dataController: known({
  name: { bg: '„Сладка роза“ ЕООД', en: 'Sladka Roza EOOD' },
  messagesKeptFor: { bg: '6 месеца', en: '6 months' },
}),
```

- **On the site** The privacy notice: "Who we are" names the controller (with the company's ЕИК and address when it is the company from
  question 19), and "Orders and messages" says how long messages are kept.
- **Check** It is the company the footer and the terms name, written the same way, unless the owners say otherwise. Change
  `CONTENT_UPDATED.privacy`.

## 22. SuperHosting access

- **BG** Можете ли да ни дадете достъп до профила в SuperHosting?
- **EN** Can you give us access to the SuperHosting account?
- **If unclear** Ask them to add us as a user there. Don't take the password in a chat.
- **Edit** `superHostingAccess`, once you have signed in. Never write a password in the repository.

```ts
// lib/facts.ts
superHostingAccess: known('received'),
```

- **On the site** Nothing.
- **Check** You can see the domain's DNS records.

## 23. Real photos

- **BG** Можете ли да ни пратите истински снимки?
- **EN** Can you send us real photos?
- **If unclear** Send them [photo-guide.md](photo-guide.md). Ask for the original files, not through Viber.
- **Edit** Take them in: [scripts/photos/README.md](../scripts/photos/README.md). Then `photos`.

```ts
// lib/facts.ts
photos: known('none'),
```

```ts
// lib/facts.ts, or
photos: known('received'),
```

- **On the site** Nothing yet: today's pictures stay until a page uses them.
- **Check** Look at every picture that was written. Use only what question 24 allows. `pnpm facts` is red if none was taken in.

## 24. Photo rights

- **BG** Кой е снимал и може ли да ги публикуваме?
- **EN** Who took the photos, and may we publish them?
- **If unclear** A hired photographer has to agree, in writing. People in a photo have to agree too.
- **Edit** `photoRights`.

```ts
// lib/facts.ts
photoRights: known({ mayPublish: true, credit: { bg: 'Снимки: Иван Петров', en: 'Photos: Ivan Petrov' } }),
```

```ts
// lib/facts.ts, or
photoRights: known({ mayPublish: true }),
```

- **On the site** Nothing yet: showing the photographer's name needs code.
- **Check** `pnpm facts` is red if we have photos we may not publish. Then take them off: `pnpm photos --remove NAME`.

## 25. Macarons and celebration cakes

- **Retired** 2026-12-13. The site offers only pops now, and says nothing of macarons or cakes, so there is nothing to ask or fill in.
  The number stays, so the owners' numbering of the other questions doesn't change. `pnpm facts` lists it as retired.

## 26. Reviews

- **BG** Имате ли отзиви, които клиентите са разрешили да покажем?
- **EN** Do you have reviews that customers allowed you to show?
- **If unclear** Who said it, when, and how did they agree? Which order of theirs is it, in the chats? The about page says it shows only
  reviews from customers whose orders are in the chats, with their permission. `ordered` names that order; a review without one isn't shown,
  and `pnpm facts` says so.
- **Edit** `reviews`, in the customer's own words and language.

```ts
// lib/facts.ts
reviews: known([
  { text: 'Децата ги изядоха за минута!', locale: 'bg', name: 'Елена', ordered: 'Viber, 2026-11-28', permission: 'Viber, 2026-12-10' },
]),
```

```ts
// lib/facts.ts, or
reviews: known([]),
```

- **On the site** Page: the about page, under the story (it needs question 27 too). The order and the permission are never shown.
- **Check** Never shorten one so that it means something else.

## 27. About us

- **BG** Разкажете ни за себе си: кои сте, как започнахте?
- **EN** Tell us about yourselves: who are you, how did you start?
- **If unclear** Names, the town, since when, why cake pops. Three sentences are enough.
- **Edit** `about`, one `{ bg, en }` per paragraph.

```ts
// lib/facts.ts
about: known([
  { bg: 'Печем заедно от 2020 г.', en: 'We have baked together since 2020.' },
  { bg: 'Всичко започна с един рожден ден.', en: 'It all began with a birthday.' },
]),
```

- **On the site** Page: the about page; it appears with this answer.
- **Check** Let them read it before publishing.

## 28. Google Business profile

- **BG** Имате ли профил в Google Business? Линк?
- **EN** Do you have a Google Business profile? The link?
- **If unclear** Search for the bakery in Google Maps together with them.
- **Edit** `googleProfile`.

```ts
// lib/facts.ts
googleProfile: known('https://maps.app.goo.gl/AbCdEf123'),
```

```ts
// lib/facts.ts, or
googleProfile: known('none'),
```

- **On the site** Page: the about page, as a link.
- **Check** The link opens their profile. Its phone and hours agree with questions 13 and 18.
