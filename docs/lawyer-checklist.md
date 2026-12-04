# Въпроси към юриста · Questions for the lawyer

Сайтът е на малка сладкарска работилница (кейк попс, поръчки през Viber и WhatsApp, без онлайн плащане). Текстовете по-долу са писани от нас, не от
юрист. Общите условия не се публикуват, докато някой не ги прегледа (`termsChecked` в `lib/rules.ts`). Отговорете направо до всеки въпрос.

A small bakery's site (cake pops, orders by Viber and WhatsApp, no payment online). We wrote the texts below, not a lawyer. The terms of sale
are not published until someone has checked them (`termsChecked` in `lib/rules.ts`). Answer next to each question.

Where: page and section, then the words' place in `dictionaries/fact-pages.ts` (or the privacy dictionary in `dictionaries/bg.ts`).

## Общи условия · Terms (`/bg/terms`, `/en/terms`)

1. **Право на отказ / Right of withdrawal** (`terms.withdrawal.law`, `.custom`). Изключваме 14-дневния отказ по чл. 57, т. 4 ЗЗП (бързо
   развалящи се храни), а по т. 3 само за поръчки по индивидуални изисквания. Достатъчно ли е, при годност от няколко дни? · We exclude the
   14-day withdrawal under Art. 57(4) (perishable), and Art. 57(3) only for orders made to the customer's specifications. Is that right for
   pops that keep a few days?
2. **Сключване на договора / When the contract is made** (`terms.contract.body`, `.writing`). Договорът е сключен с потвърждението ни в чата.
   Потвърждението в Viber/WhatsApp траен носител ли е по ЗЗП? Списъкът с основни условия в него пълен ли е? · The contract is made
   when we confirm in the chat. Is a Viber/WhatsApp message a durable medium? Is the list of key terms in it complete?
3. **Преддоговорна информация / Pre-contract information** (the whole page, `/bg/ordering`). Има ли всичко по чл. 47 ЗЗП и чл. 4 ЗЕТ
   (продавач, цена, плащане, доставка, рекламации, гаранция за съответствие, извънсъдебни спорове)? Липсва ли нещо? · Is everything
   Art. 47 and the E-Commerce Act Art. 4 ask for there? Is anything missing?
   „Твоята кутия“ води към тези страници до бутоните за изпращане („Полезно:“); на телефон връзките са под бутоните, на същия екран, преди
   изпращането. Достатъчно ли е? · "Your box" links these pages by the send buttons ("Good to know:"); on a phone the links follow the
   buttons, still on the same screen, before sending. Is that enough?
4. **Аванс / Advance payment** (`ordering.payment.deposit`, the owners' `afterOrdering.cancel`). Пишем „аванс“, не „капаро“. Връща ли се при
   анулиране преди датата, и законни ли са сроковете за анулиране на собствениците? · We say "advance payment", not a deposit kept under
   Art. 93 ЗЗД. Is it refunded on cancelling before the date, and are the owners' cancelling deadlines lawful?
5. **Гаранция за съответствие / Legal guarantee of conformity** (`terms.complaints.rights`). Правилно ли са описани правата по ЗПЦСЦУПС
   (замяна, после по-ниска цена или връщане на парите) и срокът за бързо развалящи се храни? · Are the remedies and the time limit right for
   perishable food?
6. **Извънсъдебни спорове / Disputes out of court** (`terms.complaints.disputes`). Препращаме към КЗП и помирителните комисии; платформата за ОРС
   е закрита от юли 2025 г. Достатъчно ли е, трябва ли да посочим конкретен орган за алтернативно решаване на спорове? · We point to the КЗП and its
   conciliation committees (the EU ODR platform closed in July 2025). Must we name a specific ADR body?
7. **Цени / Prices** (`terms.prices`). Само в евро, с ДДС или „не сме регистрирани по ДДС“. Нужно ли е още двойно обозначаване в лева? ·
   Euros only. Is showing prices in leva as well still required?
8. **Поръчки по телефона / Phone orders** (`terms.contract.body`). Поръчка по телефона става договор с писменото ни потвърждение в чата. Нужно ли
   е нещо повече (напр. информация преди разговора, потвърждение на траен носител)? · A phone order becomes a contract with our written
   confirmation in the chat. Is anything more needed?
9. **Доставка / Delivery** (`terms.getting`, `/bg/ordering`). Кога рискът минава у клиента и какъв е срокът, ако не е уговорена дата? · When
   does the risk pass to the customer, and what is the deadline when no date was agreed?
10. **Информация по чл. 4 ЗЕТ / E-Commerce Act Art. 4** (the footer's company line, `terms.seller`). Достатъчен ли е редът във футъра (фирма,
    ЕИК, адрес, ДДС №)? Трябва ли да посочим БАБХ като надзорен орган? · Is the footer line (company, EIK, address, VAT number) enough? Must
    we name the BFSA as the supervising authority?
11. **Език / Language**. Кой текст е обвързващ, българският или английският? · Which version binds, the Bulgarian or the English one?

## Алергени · Allergens (`/bg/allergens`)

12. **Задължителна информация / Mandatory food information** (the whole page). Показваме алергени, съставки, съхранение, годност и
   производителя (чл. 9 и 14 от Регламент 1169/2011). Нужни ли са още нетно количество, срок на годност при доставка или друго? · We show
   allergens, ingredients, storage, shelf life and the producer. Do we also need net quantity, the date at delivery, or anything else?
13. **Съставки по форми / Ingredients per shape** (`/bg/allergens`, question 8 in docs/client-answers.md). Питаме за съставките само по вкус;
    за формите с добавки (напр. ескимо с бадеми) показваме допълнителните алергени, не пълен списък на съставките. Достатъчно ли е по
    чл. 9(1)(б) и чл. 18 от Регламент 1169/2011, или всяка форма трябва да има свой пълен списък? · We ask for ingredients per flavour only;
    for a shape with extras (a cakesicle with almonds) we show its extra allergens, not a full ingredients list. Is that enough under
    Art. 9(1)(b) and 18, or does each shape need its own full list?
14. **Следи / Traces** (`allergens.traces`, `glance.absent`). Изразът „може да съдържа следи от“ и редът „в нито един вкус, дори като следи“
    допустими ли са така? · Are "may contain traces of" and "in none of our flavours, not even as traces" acceptable as worded?

## Поверителност · Privacy (`/bg/privacy`)

15. **Администратор и срокове / Controller and how long** (`privacy.controller`, `.kept`). Достатъчни ли са за чл. 13 GDPR, заедно с
    основанията, описани в „Поръчки и съобщения“? · Are these enough for GDPR Art. 13, with the grounds in "Orders and messages"?

## Отзиви · Reviews (`/bg/about`)

16. **Проверка на отзивите / How reviews are checked** (`about.reviewsNote`). „Показваме само отзиви от клиенти, чиито поръчки са в чатовете
    ни, и само с тяхно разрешение.“ Достатъчно ли е по правилата за нелоялни търговски практики (Директива 2005/29/ЕО, чл. 7, пар. 6)? · Is that enough for UCPD Art. 7(6)?
17. **Имената на клиентите / Reviewers' names** (the reviews' `name`, `permission`). Показваме името, както клиентът иска. Достатъчно ли е
    „да“ в чата като съгласие по GDPR, и как да пазим доказателство за него? · We show the name as the customer wants it. Is a "yes" in the
    chat enough consent under the GDPR, and how should we keep proof of it?

---

След прегледа · After the check: in `lib/rules.ts`, `termsChecked` = `known({ by: '…', date: '…', answers: '…' })`, with `answers` the
code `pnpm facts` prints (docs/client-answers.md, "The terms' check").
