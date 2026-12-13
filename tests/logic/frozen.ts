import { flavourIds } from '../../dictionaries';
import * as box from '../../lib/box';
import * as storage from '../../lib/box-storage';
import * as text from '../../lib/box-text';
import * as prices from '../../lib/prices';
import { owner, sample, type Rules } from '../../lib/rules';
import * as seo from '../../lib/seo';
import type { OrderChannel } from '../../lib/site';

/*
 * The site's functions on made-up rules that never change, so a test can work a price out by hand and an owner's answer can't break
 * it. The logic specs import from here instead of lib/. A test passes its own rules, as the last argument, to try something else. What
 * the site really uses is pinned in one place: live-rules.spec.ts.
 */

const all = ['cakepop', 'disc', 'cakesicle'] as const;
const dear = { cakepop: owner(290), disc: sample(350), cakesicle: sample(410) };
const plain = { cakepop: owner(250), disc: sample(310), cakesicle: sample(370) };

export const frozen: Rules = {
  prices: { cocoa: dear, vanilla: plain, brownie: dear, redvelvet: plain, funfetti: plain, oreo: plain },
  pairs: { cocoa: all, vanilla: all, brownie: all, redvelvet: all, funfetti: all, oreo: all },
  weights: { cakepop: 65, disc: 45, cakesicle: 120 },
  boxes: { smallest: 6, largest: 24 },
  charges: { box: 0, discounts: [] },
  vatIncluded: true,
  leadDays: 5,
};

export const viber: OrderChannel = { id: 'viber', name: 'Viber', company: 'Rakuten Viber' };
export const whatsapp: OrderChannel = { id: 'whatsapp', name: 'WhatsApp', company: 'Meta' };

/** A function whose rules are its last, optional parameter, now with the frozen ones as its default */
function bind<F extends (...args: never[]) => unknown>(fn: F): F {
  const bound = (...args: unknown[]) => {
    const own = args[fn.length] as Partial<Rules> | undefined;
    // more than rules can come this way (an index, from map)
    const rules = own?.boxes ? own : frozen;
    return (fn as unknown as (...all: unknown[]) => unknown)(...Array.from({ length: fn.length }, (_, i) => args[i]), rules);
  };
  return bound as unknown as F;
}

export * from '../../lib/box';
export const boxSizes = box.sizesSold(frozen);
export const startBox = box.emptyBox(6);
export const isBoxSize = bind(box.isBoxSize);
export const nextSize = bind(box.nextSize);
export const popsCents = bind(box.popsCents);
export const hasSamplePrice = bind(box.hasSamplePrice);
export const boxPriceParts = bind(box.boxPriceParts);
export const boxPrice = bind(box.boxPrice);
export const priceNow = bind(box.priceNow);
export const priceSoFar = bind(box.priceSoFar);
export const addPop = bind(box.addPop);
export const sizeUpAndAdd = bind(box.sizeUpAndAdd);
export const fillRest = bind(box.fillRest);
export const mixRest = bind(box.mixRest);

export * from '../../lib/prices';
export const popPrice = bind(prices.popPrice);
export const isSold = bind(prices.isSold);
export const shapesSold = bind(prices.shapesSold);
export const flavoursSold = bind(prices.flavoursSold);
export const shapesOnSale = bind(prices.shapesOnSale);
export const boxSum = bind(prices.boxSum);
export const sumPopPrices = bind(prices.sumPopPrices);
export const hasPlaceholder = bind(prices.hasPlaceholder);
export const cakePopBoxRange = bind(prices.cakePopBoxRange);

export * from '../../lib/box-text';
export const popPriceText = bind(text.popPriceText);
export const popWeightText = bind(text.popWeightText);
export const tally = bind(text.tally);
export const tallyParts = bind(text.tallyParts);
export const stripTally = bind(text.stripTally);
export const priceFlash = bind(text.priceFlash);
export const priceNoteText = bind(text.priceNoteText);
export const popMessage = bind(text.popMessage);
export const boxFullNote = bind(text.boxFullNote);
export const boxFullMessage = bind(text.boxFullMessage);
export const sizeUpMessage = bind(text.sizeUpMessage);
export const fillRestMessage = bind(text.fillRestMessage);
export const mixRestMessage = bind(text.mixRestMessage);
export const undoMessage = bind(text.undoMessage);
export const stepBarName = bind(text.stepBarName);
export const stepBarDetail = bind(text.stepBarDetail);
export const boxSummary = bind(text.boxSummary);
/** The summary with a handover picked (bind keeps only the arguments before the rules) */
export const boxSummaryWith = (b: box.Box, t: text.BoxWords, locale: 'bg' | 'en', handover: text.HandoverInput) =>
  text.boxSummary(b, t, locale, frozen, { handover });
export const dateNote = bind(text.dateNote);
export const boxOrder = bind(text.boxOrder);
export const didntOpenNote: typeof text.didntOpenNote = (t, locale, channels = [viber, whatsapp]) => text.didntOpenNote(t, locale, channels);
export const channelsPrivacyParagraph: typeof text.channelsPrivacyParagraph = (t, locale, channels = [viber, whatsapp]) =>
  text.channelsPrivacyParagraph(t, locale, channels);

export * from '../../lib/box-storage';
export const loadBox: typeof storage.loadBox = (from, now, menu = flavourIds, rules = frozen) => storage.loadBox(from, now, menu, rules);

export * from '../../lib/seo';
export const flavourOffers = bind(seo.flavourOffers);
