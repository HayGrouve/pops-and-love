# Putting in the owners' answers

For the person who has the answers. Work down the list. You don't need to read any other code.

1. Make a branch.
2. Go question by question. Nearly every answer is one line in [lib/facts.ts](../lib/facts.ts).
3. Run `pnpm facts`. It shows what is done, what is missing, and answers that can't be right.
4. Run `pnpm exec tsc --noEmit`, `pnpm lint` and `pnpm exec playwright test -c playwright.logic.config.ts`.
5. Open a pull request. `pnpm facts --launch` must pass before launch (questions 1–22).

## How to fill a field

- `unknown` → `known(the answer)`. The comment above the field shows the form.
- `unconfirmed(x)` → `known(x)`. The site already shows `x`. If the owners gave something else, change it where the comment says, too.
- Words for visitors: `{ bg: '…', en: '…' }`. Write both. Bulgarian uses „ти“.
- Money is whole cents: €3.50 is `350`. Dates: `2027-01-31`. Times: `09:00`.
- They answered for some flavours only? Fill those. The rest stay `unknown`.
- Not sure what they meant? Leave it `unknown` and ask. Never guess, above all for allergens.
- Changed words on the home page or the privacy page? Change its date in `lib/site.ts` `CONTENT_UPDATED`.

A test that fails after a change of price, shape, size or contact usually holds the old value. Check the new value is right, then
write it in the test. Don't change a test for any other reason.

"Next" below means the pages that will show these facts. They aren't built yet: until then, a new fact changes nothing visitors see.

## 1. Cake pop prices

- **BG** Остават ли цените на кейк попс – 2,90 € за малина и солен карамел и 2,50 € за останалите?
- **EN** Do the cake pop prices stay: €2.90 for Raspberry and Salted caramel, €2.50 for the rest?
- **If unclear** Is this the round cake pop, and is it the price of one?
- **Edit** Same: `cakePopPrices` → `known(cakePopPrices)`. Different: change the number in `lib/prices.ts` `popPrices` first.
- **On the site** The menu, every total, the message to the owners, the search data.
- **Check** The menu's prices; a full box's total by hand. `tests/logic/prices.spec.ts` holds the old prices.

## 2. Disc and cakesicle prices

- **BG** Колко струват близалката и ескимото за всеки вкус?
- **EN** What do the disc and the cakesicle cost, for each flavour?
- **If unclear** Get 12 numbers (6 flavours × 2 shapes), or "the same for all flavours".
- **Edit** `lib/prices.ts` `popPrices`: each `sample(350)` becomes `owner(350)` with the real cents. Then
  `discAndCakesiclePrices` → `known(popPrices)`.
- **On the site** The real prices. Every "sample price" mark goes away by itself.
- **Check** No "sample price" left. When no `sample(…)` is left, lint asks you to delete the unused `sample` helper: do.
- **Forces a decision** A shape that isn't made at all is question 3. Same price for two shapes is fine: the test that wants
  prices to go up with the shape has to change. About 12 logic tests expect "sample price" or the old sums: give them the new ones.

## 3. All flavours in all shapes

- **BG** Правите ли и шестте вкуса и в трите форми?
- **EN** Do you make all six flavours in all three shapes?
- **If unclear** Go through a table of 6 × 3: yes or no in each place.
- **Edit** All made: `soldPairs` → `known(popPrices)`. One isn't: `lib/prices.ts` `popPrices`, write `notSold` in place of its price,
  e.g. `disc: notSold`.
- **On the site** The menu leaves that shape out. Fill and Mix don't use it. A box someone saved earlier loses those pops, with a
  short note saying so. Search data leaves out a flavour with no cake pop.
- **Check** Open that flavour in the menu on a phone and on a computer: two shapes side by side, no gap. About 20 logic tests fail for
  one pair, because they use it as their example: give them a pair that is sold.
- **Forces a decision** *A flavour not made in one shape*: handled, as above. *No discs, or no cakesicles, at all*: `notSold` for all
  six. The builder handles it and drops the shape from "Fill and mix with" (with one shape left, that choice goes away). Words to
  change by hand in both dictionaries: `flavours.intro`, `how.stepsBox`, `box.sizesLine` if they promise shapes. Many tests use discs
  and cakesicles and need new values (about 30 logic tests and the browser specs): allow half a day.
  *No cake pops at all*: not supported. The builder starts from the cake pop. `pnpm facts` says so; it needs new code.

## 4. Sizes

- **BG** Верни ли са размерите: кейк поп 3,8 см, близалка 6,5 см, ескимо 5 × 8 см (без клечката)?
- **EN** Are the sizes right: cake pop 3.8 cm, disc 6.5 cm, cakesicle 5 × 8 cm (without the stick)?
- **If unclear** Ask for width and height of the coated part, measured with a ruler.
- **Edit** `shapeSizes`.
- **On the site** Next. Today only the menu's pictures, which are drawn to scale.
- **Check** If a size is more than 0.5 cm off the drawing, `pnpm facts` says which. Then change the numbers in
  `scripts/shape-thumbs.mjs` and run it.

## 5. Box sizes and mixing

- **BG** Предлагате ли кутии с четен брой от 6 до 24? Може ли в една кутия да има различни форми и колко се събират?
- **EN** Do you offer boxes with any even number from 6 to 24? Can one box hold different shapes, and how many fit?
- **If unclear** Which is the biggest box? Do 24 cakesicles fit in it?
- **Edit** Same: `boxSizes` → `known(boxSizes)`, `shapesMixInOneBox` → `known(true)`.
- **On the site** The size slider, the box pictures, "6 to 24" in the words.
- **Check** Both ends of the slider.
- **Forces a decision** *A smaller biggest box* (say 18): `lib/box.ts` `LARGEST_BOX`, one number. The slider and the prices
  follow. Then change "24" by hand in both dictionaries: `meta.description`, `meta.descriptionBox`, `flavours.intro`,
  `how.stepsBox`, `box.sizesLine`. Tests that fill a box of 24 need a smaller one. A bigger box someone saved in the last 24 hours is
  dropped. *Only some sizes* (6, 12, 24): the slider moves in steps of 2, so it needs new code.
  *Shapes can't be mixed*, or *each shape has its own limit*: it needs new code in `lib/box.ts` `addPop`. `pnpm facts` stays red
  after `known(false)` until that is written.

## 6. Box price and discounts

- **BG** Влиза ли кутията в цената? Има ли отстъпки?
- **EN** Is the box included in the price? Are there discounts?
- **If unclear** How much is the box, and does it depend on its size? A discount from how many pops, on what, how big?
- **Edit** Included and no discounts: `boxCharges` → `known(boxCharges)`. Otherwise write it in `lib/prices.ts` `boxCharges` first:
  `box: 150` (€1.50 for every box) or `box: { 6: 100, 8: 120, … }` with **every** size;
  `discounts: [{ from: 12, percent: 5 }]` or `[{ from: 12, cents: 200 }]`.
- **On the site** Nothing, when the box is included. Otherwise a line for the box and a line for the discount over the total and in the
  message, and every full box's price.
- **Check** A full box: the lines add up to the total. While a box isn't full it shows only its pops.
- **Forces a decision** *The discount is for several boxes, or for a first order*: the site prices one box. Put it in words in the order
  information, or it needs new code. *Free delivery from some price up* is question 14.

## 7. VAT

- **BG** Регистрирани ли сте по ДДС? С ДДС ли са цените?
- **EN** Are you VAT-registered? Do the prices include VAT?
- **If unclear** Is there a VAT number (BG…)? Are these the prices the customer pays in the end?
- **Edit** Registered: `vatRegistered` → `known(true)`, `pricesIncludeVat` → `known(prices.vatIncluded)`.
- **On the site** "Prices include VAT", "VAT included" on the order and in the message.
- **Check** The price line, the order and the message, in both languages.
- **Forces a decision** *Not VAT-registered*: `vatRegistered` → `known(false)` and `lib/prices.ts` `prices.vatIncluded: false`. The code
  handles it: the words become "Final prices" and VAT is named nowhere. Question 19's VAT number is then `'none'`.
  *Registered, but prices are without VAT*: don't publish those. Prices to consumers must be final: add VAT to every price.

## 8. Ingredients

- **BG** Прегледайте съставките на всеки вкус и ги поправете.
- **EN** Check the ingredients of each flavour and correct them.
- **If unclear** Ask for the full list as it is on the label, most first, for sponge, cream, coating and decoration.
- **Edit** `ingredients`, one per flavour. If the short list in the flavour's bubble is wrong too: `flavours.items.<flavour>.made`
  and `.body` in both dictionaries.
- **On the site** Next: the full list. Today: the bubbles.
- **Check** Read every bubble in both languages. Does anything in the full list bring an allergen that question 9 doesn't name?

## 9. Allergens

- **BG** Кои алергени има във всеки вкус и форма? Какви следи може да има?
- **EN** Which allergens are in each flavour and shape? What traces may there be?
- **If unclear** Always ask. Which flour, which nuts, what is in the chocolate (soya lecithin, milk), what else is made in the
  kitchen? "The usual" is not an answer.
- **Edit** `allergens`, one per flavour. `contains` is for every shape; `extraIn` only adds, so a shape with fewer needs the extra
  one written only on the shapes that have it. The 14 words are in the comment.
- **On the site** Next. The list shows only when all six flavours are known.
- **Check** Read it back to the owners, flavour by flavour, before publishing. This one can hurt someone.

## 10. Claims

- **BG** Вярно ли е: ванилия от Мадагаскар, истински шоколад, ръчна изработка, приготвени за деня на поръчката?
- **EN** Is it true: Madagascan vanilla, real chocolate, handmade, baked for the day of the order?
- **If unclear** Real chocolate means cocoa butter, not a cocoa-flavoured coating. Ask for a photo of the packet.
- **Edit** `claims`, each `known(true)` or `known(false)`.
- **On the site** The words below, in both dictionaries.
- **Check** `pnpm facts` stays red for a claim that isn't true. After taking out every word below, set its field to
  `known(true)` with a comment saying the claim was removed.
- **Forces a decision** Not true, so take the words out: *vanilla*: `flavours.items.vanilla.body`, `.note`, `.made`. *Chocolate*:
  `craft.parts[1].note`, and "chocolate" in every `flavours.items`, `craft.alt`. *Handmade*: `meta.title`, `meta.description`,
  `meta.descriptionBox`, `craft.title`, `craft.parts`, `privacy.meta.title`, `privacy.sections[0]`. *Baked for the day*:
  `meta.description`, `meta.descriptionBox`, `hero.sub`, `how.steps[2]`, `how.stepsBox[2]`.

## 11. Storage and shelf life

- **BG** Как се съхраняват и колко дни са годни?
- **EN** How should they be kept, and for how many days?
- **If unclear** Fridge or room? How many degrees? Counted from baking or from pickup? The same for all shapes?
- **Edit** `storage` (words), `shelfLifeDays` (a number; the shortest, if shapes differ).
- **On the site** Next.
- **Check** The words and the number agree.

## 12. Lead time, urgent orders, days off

- **BG** Колко дни предварително се поръчва? Приемате ли спешни поръчки? Кога не работите?
- **EN** How many days ahead should people order? Do you take urgent orders? When are you closed?
- **If unclear** Working days or all days? Which weekdays, which dates this year?
- **Edit** `leadDays`: 5 stays → `known(LEAD_DAYS)`; otherwise change the number in `lib/site.ts` `LEAD_DAYS` first. Then
  `urgentOrders`, `closedWeekdays`, `closedDates`.
- **On the site** "Order at least 5 days ahead", everywhere, in both languages. The rest: next.
- **Check** How to order, and the line by the Send button. `tests/box-page.spec.ts` and `tests/logic/box-text.spec.ts` hold "5".
- **Forces a decision** *Working days*, or *a different time for big orders*: the sentence says plain days. Change the sentence in the
  dictionaries (three places each).

## 13. Pickup

- **BG** Откъде се взимат поръчките, в кои дни и часове? Да се вижда ли адресът на сайта?
- **EN** Where are orders picked up, on which days and at what times? Should the site show the address?
- **If unclear** The city at least. If the address is a home, ask again whether they want it public.
- **Edit** `pickup`. No address on the site: leave `address` out. Don't write it here at all.
- **On the site** Next.
- **Check** Hours against question 12's days off.
- **Forces a decision** *No pickup*: `known('none')`, and the words "Collect or have it delivered" need changing: `how.steps[2]`,
  `how.stepsBox[2]`, `box.order.blanks`, `box.summary.delivery`.

## 14. Delivery

- **BG** Докъде доставяте, как и колко струва?
- **EN** Where do you deliver, how, and what does it cost?
- **If unclear** Own car or courier? One price per city? Do they survive a courier in summer?
- **Edit** `delivery`: one zone per price. Price agreed each time: `cents: null`.
- **On the site** Next. Today: "Delivery is extra, priced when you order" (`box.priceNote`, `how.stepsBox[2]`).
- **Check** That sentence is still true. Free delivery from some price up: `freeFromCents`, and the sentence has to change.
- **Forces a decision** *No delivery*: `known('none')`, and the same words as in question 13.

## 15. Payment and deposit

- **BG** Как се плаща и искате ли предплащане (капаро)?
- **EN** How do people pay, and do you ask for a deposit?
- **If unclear** How much, when, and is it given back if the order is cancelled?
- **Edit** `payment`.
- **On the site** Next.
- **Check** It agrees with question 16. Never put an IBAN here: the owners send it themselves.

## 16. Cancelling, changing the date, complaints

- **BG** До кога може да се откаже поръчка или да се смени датата? Какво се прави при оплакване?
- **EN** Until when can an order be cancelled or moved? What happens with a complaint?
- **If unclear** How many days before, and what happens to the deposit? Who do people write to?
- **Edit** `afterOrdering`.
- **On the site** Next.
- **Check** It doesn't take away what the law gives people. If unsure, ask someone who knows.

## 17. Replies and confirming

- **BG** Кой отговаря, колко бързо и кога една поръчка е потвърдена?
- **EN** Who replies, how fast, and when is an order confirmed?
- **If unclear** Is it confirmed after a reply, or after the deposit? Do they reply at weekends?
- **Edit** `replies`.
- **On the site** Next.
- **Check** It is a promise they can keep in a busy week.

## 18. Contacts

- **BG** Верни ли са телефонът (с Viber и WhatsApp), имейлът, Instagram и TikTok?
- **EN** Are the phone (with Viber and WhatsApp), the email, Instagram and TikTok right?
- **If unclear** Send a message to that number on both apps and see who answers.
- **Edit** Right: `contacts` → `known(CONTACT)`, `orderChannels` → `known(ORDER_CHANNELS)`. Wrong: change `lib/site.ts` `CONTACT`
  first (all forms of the phone number).
- **On the site** The call section, the footer, the Send buttons, the privacy notice, the search data.
- **Check** Tap every one of them on a phone.
- **Forces a decision** *Not on Viber*, or *not on WhatsApp*: delete its line from `lib/site.ts` `ORDER_CHANNELS`. The code handles it:
  its button, link and privacy words go. `tests/logic/channels.spec.ts` lists both.

## 19. Company details

- **BG** Име на фирмата, ЕИК, адрес на регистрация, ДДС номер?
- **EN** Company name, EIK, registered address, VAT number?
- **If unclear** Look it up in the Trade Register by its EIK and send them what you found.
- **Edit** `company`. The English name is the Bulgarian one in Latin letters. No VAT number: `'none'`.
- **On the site** Next.
- **Check** `pnpm facts` checks the EIK's last digit, and that VAT agrees with question 7.
- **Forces a decision** *No company yet* (a private person): stop. They may not sell food without one. Leave it `unknown`.

## 20. BFSA registration

- **BG** Имате ли регистрация в БАБХ? Какъв е номерът?
- **EN** Do you have a BFSA (food safety agency) registration? What is its number?
- **If unclear** Ask for a photo of the certificate.
- **Edit** `bfsaRegistration`.
- **On the site** Next.
- **Check** The number against the photo.
- **Forces a decision** *Not registered*: stop the launch. Leave it `unknown`.

## 21. Data controller

- **BG** Кой отговаря за личните данни и колко време пазите съобщенията?
- **EN** Who is responsible for personal data, and how long do you keep messages?
- **If unclear** Usually the company from question 19. Do they ever delete old chats?
- **Edit** `dataController`.
- **On the site** Next: the privacy notice ("Who we are", "Orders and messages").
- **Check** The privacy notice says the same, in both languages. Change `CONTENT_UPDATED.privacy`.

## 22. SuperHosting access

- **BG** Можете ли да ни дадете достъп до профила в SuperHosting?
- **EN** Can you give us access to the SuperHosting account?
- **If unclear** Ask them to add us as a user there. Don't take the password in a chat.
- **Edit** `superHostingAccess` → `known('received')` once you have signed in. Never write a password in the repository.
- **On the site** Nothing.
- **Check** You can see the domain's DNS records.

## 23. Real photos

- **BG** Можете ли да ни пратите истински снимки?
- **EN** Can you send us real photos?
- **If unclear** Send them [photo-guide.md](photo-guide.md). Ask for the original files, not through Viber.
- **Edit** Take them in: [scripts/photos/README.md](../scripts/photos/README.md). Then `photos` → `known('received')`, or
  `known('none')` if there won't be any.
- **On the site** Next. Until a page uses them, nothing: today's pictures stay.
- **Check** Look at every picture that was written. Use only what question 24 allows.

## 24. Photo rights

- **BG** Кой е снимал и може ли да ги публикуваме?
- **EN** Who took the photos, and may we publish them?
- **If unclear** A hired photographer has to agree, in writing. People in a photo have to agree too.
- **Edit** `photoRights`.
- **On the site** Next: the photographer's name, if they want it.
- **Check** `pnpm facts` is red if we have photos we may not publish. Then take them off: `pnpm photos --remove NAME`.

## 25. Macarons and celebration cakes

- **BG** Правите ли макарони и торти за празници?
- **EN** Do you make macarons and celebration cakes?
- **If unclear** To order only? Should the site say so at all?
- **Edit** Both: `otherBakes` → `known({ macarons: true, celebrationCakes: true })`.
- **On the site** Today: `craft.note` and `close.box.body` in both dictionaries.
- **Check** Those two sentences.
- **Forces a decision** *One or neither*: say so in `known(…)` and change those two sentences.

## 26. Reviews

- **BG** Имате ли отзиви, които клиентите са разрешили да покажем?
- **EN** Do you have reviews that customers allowed you to show?
- **If unclear** Who said it, when, and how did they agree?
- **Edit** `reviews`, in the customer's own words and language. None: `known([])`.
- **On the site** Next. The permission is never shown.
- **Check** Never shorten one so that it means something else.

## 27. About us

- **BG** Разкажете ни за себе си: кои сте, как започнахте?
- **EN** Tell us about yourselves: who are you, how did you start?
- **If unclear** Names, the town, since when, why cake pops. Three sentences are enough.
- **Edit** `about`, one `{ bg, en }` per paragraph.
- **On the site** Next.
- **Check** Let them read it before publishing.

## 28. Google Business profile

- **BG** Имате ли профил в Google Business? Линк?
- **EN** Do you have a Google Business profile? The link?
- **If unclear** Search for the bakery in Google Maps together with them.
- **Edit** `googleProfile`, the link or `known('none')`.
- **On the site** Next.
- **Check** The link opens their profile. Its phone and hours agree with questions 13 and 18.
